import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { LRUCache } from "lru-cache";
import { r2, bucketName } from "../config/r2.js";
import prisma from "../config/prisma.js";
import { getOverviewData, getAnnotatorsData } from "./adminController.js";

// Bounded LRU cache for presigned URLs (max 5,000 entries, 3.5h TTL)
// Reuses the exact same URL string for 3.5 hours and sets ResponseCacheControl for 4h browser caching
const presignedUrlCache = new LRUCache({
  max: 5000,
  ttl: 3.5 * 60 * 60 * 1000,
});

async function getStablePresignedUrl(imagePath) {
  const cachedUrl = presignedUrlCache.get(imagePath);
  if (cachedUrl) {
    return cachedUrl;
  }

  const command = new GetObjectCommand({
    Bucket: bucketName,
    Key: imagePath,
    ResponseCacheControl: "private, max-age=14400", // Instructs annotator browser to cache locally for 4h
  });

  const url = await getSignedUrl(r2, command, { expiresIn: 14400 }); // 4-hour token
  presignedUrlCache.set(imagePath, url);
  return url;
}

/**
 * Builds an EXACT-match Prisma filter for the sidebar search box.
 * Matches any of:
 *   - Image index:    "123", "#123", "image 123"
 *   - Full image path: "images/655eaa618936848736e5241b_p20.png"
 *   - Filename only:   "655eaa618936848736e5241b_p20.png"
 *   - Book ID:         "655eaa618936848736e5241b"
 * Text matches are exact (case-insensitive), never partial.
 */
function buildExactSearchCondition(rawSearch) {
  const search = rawSearch.trim();
  const indexMatch = search.match(/^(?:image\s*#?|#)?\s*(\d+)$/i);
  const exactIndex = indexMatch ? parseInt(indexMatch[1], 10) : null;

  const or = [
    { path: { equals: search, mode: "insensitive" } },
    { path: { endsWith: `/${search}`, mode: "insensitive" } }, // exact filename
    { bookId: { equals: search, mode: "insensitive" } },
  ];
  if (exactIndex !== null && exactIndex <= 2147483647) {
    or.unshift({ id: exactIndex });
  }

  return { condition: { OR: or }, exactIndex };
}

/**
 * GET /api/images/assigned
 * Fetches images assigned to the logged-in annotator (10 at a time),
 * generates Cloudflare R2 presigned URLs, and includes OCR content and annotation status.
 */
export async function getAssignedImages(req, res) {
  try {
    const userId = req.user.userId;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    // Enforce strict server ceiling of 15 to prevent mass-scraping of assigned images
    const limit = Math.min(Math.max(1, parseInt(req.query.limit, 10) || 10), 15);
    const filter = req.query.filter || "all"; // "all" | "unsaved" | "saved"
    const search = (req.query.search || "").trim();

    // 1. Find active assignments
    let targetUserId = userId;
    if (req.user.role === "ADMIN" && req.query.annotatorId) {
      targetUserId = req.query.annotatorId;
    }

    let assignments = await prisma.assignment.findMany({
      where: { assigneeId: targetUserId },
      include: {
        assignee: {
          select: { id: true, firstName: true, lastName: true, username: true },
        },
      },
      orderBy: { startIndex: "asc" },
    });

    // If an Admin has no direct assignments to themselves, pick the real assignments created in the database
    if (assignments.length === 0 && req.user.role === "ADMIN") {
      assignments = await prisma.assignment.findMany({
        include: {
          assignee: {
            select: { id: true, firstName: true, lastName: true, username: true },
          },
        },
        orderBy: { createdAt: "desc" },
      });
    }

    // If still no assignments exist in the database, return empty
    if (assignments.length === 0) {
      return res.status(200).json({
        items: [],
        pagination: {
          page: 1,
          limit,
          totalFiltered: 0,
          totalPages: 0,
        },
        stats: {
          total: 0,
          completed: 0,
          unsaved: 0,
        },
        assignments: [],
        message: "No image ranges have been assigned yet. Please assign an image range (e.g. 1 to 5) in Admin Dashboard.",
      });
    }

    // Strictly restrict query to the assigned ranges (e.g. 1 to 5 only)
    const rangeConditions = assignments.map((a) => ({
      id: { gte: a.startIndex, lte: a.endIndex },
    }));

    // 2. Build query filter based on tab (all, unsaved, saved) and search
    let whereCondition = {};
    if (filter === "saved") {
      whereCondition = {
        AND: [
          { OR: rangeConditions },
          { annotation: { status: { in: ["COMPLETED", "APPROVED"] } } },
        ],
      };
    } else if (filter === "unsaved") {
      whereCondition = {
        AND: [
          { OR: rangeConditions },
          {
            OR: [
              { annotation: null },
              { annotation: { status: { in: ["PENDING", "NEEDS_REVISION"] } } },
            ],
          },
        ],
      };
    } else {
      whereCondition = { OR: rangeConditions };
    }

    // Exact search filter: index, image path / filename, or book ID
    let searchedIndex = null;
    if (search) {
      const { condition, exactIndex } = buildExactSearchCondition(search);
      searchedIndex = exactIndex;
      whereCondition = { AND: [whereCondition, condition] };
    }

    const orderByCondition =
      filter === "saved"
        ? [{ annotation: { updatedAt: "desc" } }, { id: "desc" }]
        : { id: "asc" };

    // 3. Parallelize all 4 database queries via Promise.all to eliminate sequential network waterfall
    const [totalAssigned, completedCount, totalFiltered, images] = await Promise.all([
      prisma.image.count({
        where: { OR: rangeConditions },
      }),
      prisma.annotation.count({
        where: {
          status: { in: ["COMPLETED", "APPROVED"] },
          image: { OR: rangeConditions },
        },
      }),
      prisma.image.count({ where: whereCondition }),
      prisma.image.findMany({
        where: whereCondition,
        include: {
          annotation: {
            include: {
              reviewer: {
                select: { id: true, firstName: true, lastName: true, username: true },
              },
            },
          },
        },
        orderBy: orderByCondition,
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    // 6. Generate Cloudflare R2 presigned URLs (cached & stable)
    const items = await Promise.all(
      images.map(async (img) => {
        let imageUrl = "";
        try {
          imageUrl = await getStablePresignedUrl(img.path);
        } catch (r2Err) {
          console.error(`Error generating R2 signed URL for ${img.path}:`, r2Err.message);
        }

        const isCorrected = img.annotation?.status === "COMPLETED";
        const reviewerName = img.annotation?.reviewer
          ? `${img.annotation.reviewer.firstName || ""} ${img.annotation.reviewer.lastName || ""}`.trim() || img.annotation.reviewer.username
          : null;

        return {
          id: img.id,
          bookId: img.bookId,
          path: img.path,
          filename: img.path.split("/").pop(),
          imageUrl,
          originalText: img.content || "",
          corrected_output: img.annotation?.correctedContent ?? img.content ?? "",
          corrected: isCorrected,
          status: img.annotation?.status || "PENDING",
          updatedAt: img.annotation?.updatedAt || null,
          reviewNotes: img.annotation?.reviewNotes || null,
          reviewedAt: img.annotation?.reviewedAt || null,
          reviewerName,
        };
      })
    );

    return res.status(200).json({
      items,
      pagination: {
        page,
        limit,
        totalFiltered,
        totalPages: Math.ceil(totalFiltered / limit) || 1,
      },
      stats: {
        total: totalAssigned,
        completed: completedCount,
        unsaved: Math.max(0, totalAssigned - completedCount),
      },
      assignments: assignments.map((a) => ({
        id: a.id,
        range: `${a.startIndex}–${a.endIndex}`,
        startIndex: a.startIndex,
        endIndex: a.endIndex,
        assigneeName: a.assignee
          ? `${a.assignee.firstName || ""} ${a.assignee.lastName || ""}`.trim() || a.assignee.username
          : "Annotator",
      })),
      searchMeta: {
        searchedIndex,
        isIndexSearch: searchedIndex !== null,
      },
    });
  } catch (error) {
    console.error("Get assigned images error:", error);
    return res.status(500).json({ message: "Failed to fetch assigned images." });
  }
}

/**
 * POST /api/images/save-annotation
 * Saves corrected OCR ground-truth text into the annotations table
 * and logs to annotation_history.
 */
export async function saveAnnotation(req, res) {
  try {
    const { imageId, correctedContent, status = "COMPLETED" } = req.body;
    let userId = req.user.userId;

    const imgId = parseInt(imageId, 10);
    if (isNaN(imgId)) {
      return res.status(400).json({ message: "Valid numeric imageId is required." });
    }

    // Run assignment verification and image existence check in parallel (1 roundtrip instead of 2)
    const assignmentPromise = req.user.role === "ADMIN"
      ? prisma.assignment.findFirst({
          where: { startIndex: { lte: imgId }, endIndex: { gte: imgId } },
        })
      : prisma.assignment.findFirst({
          where: {
            assigneeId: userId,
            startIndex: { lte: imgId },
            endIndex: { gte: imgId },
          },
        });

    const imagePromise = prisma.image.findUnique({
      where: { id: imgId },
      include: { annotation: true },
    });

    const [assignment, image] = await Promise.all([assignmentPromise, imagePromise]);

    if (req.user.role === "ADMIN") {
      if (assignment?.assigneeId) {
        userId = assignment.assigneeId;
      }
    } else if (!assignment) {
      return res.status(403).json({
        message: "Forbidden: You are not assigned to annotate this image.",
      });
    }

    if (!image) {
      return res.status(404).json({ message: "Image record not found." });
    }

    const previousText = image.annotation?.correctedContent || image.content || null;

    // Save or update in annotation table
    const annotation = await prisma.annotation.upsert({
      where: { imageId: imgId },
      create: {
        imageId: imgId,
        userId,
        correctedContent: correctedContent ?? "",
        status: status || "COMPLETED",
        correctedAt: new Date(),
      },
      update: {
        userId,
        correctedContent: correctedContent ?? "",
        status: status || "COMPLETED",
        correctedAt: new Date(),
      },
    });

    // Record history in background (non-blocking)
    prisma.annotationHistory.create({
      data: {
        annotationId: annotation.id,
        oldText: previousText,
        newText: correctedContent ?? "",
      },
    }).catch((historyErr) => {
      console.warn("Could not write annotation history:", historyErr.message);
    });

    // Send immediate response to the annotator (instant UI feedback, avoids HTTP timeout)
    res.status(200).json({
      message: "Annotation saved successfully.",
      annotation,
    });

    // Notify connected clients (e.g. Admin Dashboard) in real-time in background without blocking annotator
    setImmediate(async () => {
      try {
        const io = req.app.get("io");
        if (io) {
          const [freshOverview, freshAnnotators] = await Promise.all([
            getOverviewData().catch(() => null),
            getAnnotatorsData().catch(() => null),
          ]);

          io.to("role:ADMIN")
            .to("role:REVIEWER")
            .to(`user:${userId}`)
            .emit("annotation_saved", {
              userId,
              imageId: imgId,
              status: status || "COMPLETED",
              overview: freshOverview,
              annotators: freshAnnotators,
              timestamp: new Date(),
            });
        }
      } catch (socketErr) {
        console.warn("Could not emit Socket.IO event in background:", socketErr.message);
      }
    });
  } catch (error) {
    console.error("Save annotation error:", error);
    return res.status(500).json({ message: "Failed to save annotation." });
  }
}

/**
 * GET /api/images/reviews/summary
 * Returns summary of pending review assignments for the logged in annotator
 */
export async function getMyReviewSummary(req, res) {
  try {
    const userId = req.user.userId;

    const reviewAssignments = await prisma.reviewAssignment.findMany({
      where: { reviewerId: userId, status: "ACTIVE" },
      include: {
        annotator: {
          select: { id: true, firstName: true, lastName: true, username: true },
        },
      },
      orderBy: { startIndex: "asc" },
    });

    if (reviewAssignments.length === 0) {
      return res.status(200).json({
        hasReviews: false,
        totalToReview: 0,
        pendingCount: 0,
        assignments: [],
      });
    }

    let totalImages = 0;
    let pendingCount = 0;

    for (const r of reviewAssignments) {
      const count = r.endIndex - r.startIndex + 1;
      totalImages += count;

      const reviewedCount = await prisma.annotation.count({
        where: {
          imageId: { gte: r.startIndex, lte: r.endIndex },
          status: { in: ["APPROVED", "NEEDS_REVISION"] },
        },
      });

      pendingCount += Math.max(0, count - reviewedCount);
    }

    return res.status(200).json({
      hasReviews: true,
      totalToReview: totalImages,
      pendingCount,
      assignments: reviewAssignments.map((r) => ({
        id: r.id,
        startIndex: r.startIndex,
        endIndex: r.endIndex,
        annotatorName:
          `${r.annotator?.firstName || ""} ${r.annotator?.lastName || ""}`.trim() ||
          r.annotator?.username ||
          "Annotator",
      })),
    });
  } catch (error) {
    console.error("Get review summary error:", error);
    return res.status(500).json({ message: "Failed to get review summary." });
  }
}

/**
 * GET /api/images/reviews/assigned
 * Fetches images assigned to the logged-in annotator for review
 */
export async function getAssignedReviewImages(req, res) {
  try {
    const userId = req.user.userId;
    const userRole = req.user.role;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(Math.max(1, parseInt(req.query.limit, 10) || 10), 20);
    const filter = req.query.filter || "to_review";
    const search = (req.query.search || "").trim();
    const annotatorId = req.query.annotatorId;

    let targetAnnotator = null;
    let baseWhere = null;
    let assignmentsInfo = [];

    if (userRole === "ADMIN") {
      // Admin Mode: Admin reviews by choosing an annotator account
      if (annotatorId) {
        targetAnnotator = await prisma.user.findFirst({
          where: { id: annotatorId, role: "ANNOTATOR" },
          include: {
            receivedAssignments: {
              select: { id: true, startIndex: true, endIndex: true },
              orderBy: { startIndex: "asc" },
            },
          },
        });

        if (!targetAnnotator) {
          return res.status(404).json({ message: "Selected annotator not found." });
        }

        const annotatorRanges = targetAnnotator.receivedAssignments.map((a) => ({
          id: { gte: a.startIndex, lte: a.endIndex },
        }));

        baseWhere = {
          OR: [
            { annotation: { userId: targetAnnotator.id } },
            ...(annotatorRanges.length > 0 ? annotatorRanges : []),
          ],
        };

        assignmentsInfo = targetAnnotator.receivedAssignments.map((a) => ({
          id: a.id,
          startIndex: a.startIndex,
          endIndex: a.endIndex,
          annotatorName:
            `${targetAnnotator.firstName || ""} ${targetAnnotator.lastName || ""}`.trim() ||
            targetAnnotator.username,
        }));
      } else {
        // Admin accessed review without selecting an annotator yet
        return res.status(200).json({
          items: [],
          requiresSelection: true,
          pagination: { page: 1, limit, totalFiltered: 0, totalPages: 0 },
          stats: { total: 0, toReview: 0, reviewed: 0, awaitingAnnotator: 0, pending: 0, approved: 0 },
          assignments: [],
          message: "Please select an annotator account to review.",
        });
      }
    } else {
      // Peer Reviewer Mode: Regular annotators review images assigned via ReviewAssignment
      const peerAssignments = await prisma.reviewAssignment.findMany({
        where: { reviewerId: userId },
        include: {
          annotator: {
            select: { id: true, firstName: true, lastName: true, username: true },
          },
        },
        orderBy: { startIndex: "asc" },
      });

      if (peerAssignments.length === 0) {
        return res.status(200).json({
          items: [],
          pagination: { page: 1, limit, totalFiltered: 0, totalPages: 0 },
          stats: { total: 0, toReview: 0, reviewed: 0, awaitingAnnotator: 0, pending: 0, approved: 0 },
          assignments: [],
          message: "No review assignments found.",
        });
      }

      const rangeConditions = peerAssignments.map((a) => ({
        id: { gte: a.startIndex, lte: a.endIndex },
      }));

      baseWhere = { OR: rangeConditions };
      assignmentsInfo = peerAssignments.map((a) => ({
        id: a.id,
        startIndex: a.startIndex,
        endIndex: a.endIndex,
        annotatorName:
          `${a.annotator?.firstName || ""} ${a.annotator?.lastName || ""}`.trim() ||
          a.annotator?.username ||
          "Annotator",
      }));
    }

    // Apply status filter and search to whereCondition
    let whereCondition = { AND: [baseWhere] };

    if (search) {
      whereCondition.AND.push(buildExactSearchCondition(search).condition);
    }

    if (filter === "reviewed" || filter === "approved") {
      whereCondition.AND.push({ annotation: { status: "APPROVED" } });
    } else {
      // default: "to_review" (saved by annotator as COMPLETED, waiting for review)
      whereCondition.AND.push({ annotation: { status: "COMPLETED" } });
    }

    const totalFiltered = await prisma.image.count({ where: whereCondition });
    const totalPages = Math.ceil(totalFiltered / limit) || 1;
    const skip = (page - 1) * limit;

    const images = await prisma.image.findMany({
      where: whereCondition,
      skip,
      take: limit,
      orderBy: { id: "asc" },
      include: {
        annotation: {
          include: {
            user: { select: { firstName: true, lastName: true, username: true } },
            reviewer: { select: { firstName: true, lastName: true, username: true } },
          },
        },
      },
    });

    const [totalStatsCount, approvedCount, toReviewCount] = await Promise.all([
      prisma.image.count({ where: baseWhere }),
      prisma.annotation.count({
        where: {
          AND: [{ image: baseWhere }, { status: "APPROVED" }],
        },
      }),
      prisma.annotation.count({
        where: {
          AND: [{ image: baseWhere }, { status: "COMPLETED" }],
        },
      }),
    ]);

    const items = await Promise.all(
      images.map(async (img) => {
        let imageUrl = null;
        try {
          imageUrl = await getStablePresignedUrl(img.path);
        } catch (s3Err) {
          console.warn(`Presigned URL error for image ${img.id}:`, s3Err.message);
        }

        const peerAsg = await prisma.reviewAssignment.findFirst({
          where: {
            startIndex: { lte: img.id },
            endIndex: { gte: img.id },
          },
          include: {
            reviewer: {
              select: { id: true, firstName: true, lastName: true, username: true },
            },
          },
        });

        const annotatorName = targetAnnotator
          ? `${targetAnnotator.firstName || ""} ${targetAnnotator.lastName || ""}`.trim() || targetAnnotator.username
          : img.annotation?.user
          ? `${img.annotation.user.firstName || ""} ${img.annotation.user.lastName || ""}`.trim() || img.annotation.user.username
          : "Unknown Annotator";

        return {
          id: img.id,
          bookId: img.bookId,
          path: img.path,
          originalContent: img.content || "",
          correctedContent: img.annotation?.correctedContent || "",
          status: img.annotation?.status || "PENDING",
          reviewNotes: img.annotation?.reviewNotes || "",
          annotatorName,
          reviewedAt: img.annotation?.reviewedAt || null,
          reviewerName: img.annotation?.reviewer
            ? `${img.annotation.reviewer.firstName || ""} ${img.annotation.reviewer.lastName || ""}`.trim() || img.annotation.reviewer.username
            : null,
          peerReviewerName: peerAsg?.reviewer
            ? `${peerAsg.reviewer.firstName || ""} ${peerAsg.reviewer.lastName || ""}`.trim() || peerAsg.reviewer.username
            : null,
          imageUrl,
        };
      })
    );

    return res.status(200).json({
      items,
      pagination: {
        page,
        limit,
        totalFiltered,
        totalPages,
      },
      stats: {
        total: totalStatsCount,
        toReview: toReviewCount,
        reviewed: approvedCount,
        awaitingAnnotator: Math.max(0, totalStatsCount - (toReviewCount + approvedCount)),
        pending: toReviewCount,
        approved: approvedCount,
      },
      assignments: assignmentsInfo,
      annotator: targetAnnotator
        ? {
            id: targetAnnotator.id,
            name: `${targetAnnotator.firstName || ""} ${targetAnnotator.lastName || ""}`.trim() || targetAnnotator.username,
            username: targetAnnotator.username,
            email: targetAnnotator.email,
          }
        : null,
    });
  } catch (error) {
    console.error("Get assigned review images error:", error);
    return res.status(500).json({ message: "Failed to fetch images for review." });
  }
}

/**
 * POST /api/images/reviews/decision
 * Reviewer approves or requests revision on an annotated image
 */
export async function saveReviewDecision(req, res) {
  try {
    const userId = req.user.userId;
    const { imageId, decision, notes, correctedContent } = req.body;

    const imgId = parseInt(imageId, 10);
    if (isNaN(imgId)) {
      return res.status(400).json({ message: "Valid Image ID is required." });
    }

    if (!["APPROVED", "NEEDS_REVISION"].includes(decision)) {
      return res.status(400).json({ message: "Decision must be APPROVED or NEEDS_REVISION." });
    }

    if (decision === "NEEDS_REVISION" && (!notes || !notes.trim())) {
      return res.status(400).json({ message: "Review notes are required when requesting revision." });
    }

    if (req.user.role !== "ADMIN") {
      const isAssigned = await prisma.reviewAssignment.findFirst({
        where: {
          reviewerId: userId,
          startIndex: { lte: imgId },
          endIndex: { gte: imgId },
        },
      });

      if (!isAssigned) {
        return res.status(403).json({
          message: "Forbidden: You are not assigned to review this image.",
        });
      }
    }

    const image = await prisma.image.findUnique({
      where: { id: imgId },
      include: { annotation: true },
    });

    if (!image) {
      return res.status(404).json({ message: "Image record not found." });
    }

    const previousText = image.annotation?.correctedContent || image.content || "";
    const newText = correctedContent !== undefined ? correctedContent : previousText;

    const annotation = await prisma.annotation.upsert({
      where: { imageId: imgId },
      create: {
        imageId: imgId,
        correctedContent: newText,
        status: decision,
        reviewerId: userId,
        reviewNotes: decision === "NEEDS_REVISION" ? notes.trim() : null,
        reviewedAt: new Date(),
      },
      update: {
        ...(correctedContent !== undefined && { correctedContent: newText }),
        status: decision,
        reviewerId: userId,
        reviewNotes: decision === "NEEDS_REVISION" ? notes.trim() : null,
        reviewedAt: new Date(),
      },
    });

    try {
      await prisma.annotationHistory.create({
        data: {
          annotationId: annotation.id,
          oldText: previousText,
          newText: newText,
          action: decision,
          notes: notes?.trim() || null,
        },
      });
    } catch (histErr) {
      console.warn("Could not write annotation review history:", histErr.message);
    }

    try {
      const io = req.app.get("io");
      if (io) {
        // Resolve reviewer name and target annotator for real-time notification
        let reviewerName = "Peer Reviewer";
        try {
          const revUser = await prisma.user.findUnique({
            where: { id: userId },
            select: { firstName: true, lastName: true, username: true },
          });
          if (revUser) {
            reviewerName = `${revUser.firstName || ""} ${revUser.lastName || ""}`.trim() || revUser.username;
          }
        } catch (_) {}

        let targetAnnotatorId = image.annotation?.userId || null;
        if (!targetAnnotatorId) {
          const asg = await prisma.assignment.findFirst({
            where: { startIndex: { lte: imgId }, endIndex: { gte: imgId } },
            select: { assigneeId: true },
          });
          targetAnnotatorId = asg?.assigneeId || null;
        }

        const freshOverview = await getOverviewData().catch(() => null);
        const reviewTarget = io.to("role:ADMIN").to("role:REVIEWER").to(`user:${userId}`);
        (targetAnnotatorId ? reviewTarget.to(`user:${targetAnnotatorId}`) : reviewTarget).emit(
          "review_decision_saved",
          {
            imageId: imgId,
            decision,
            reviewerId: userId,
            reviewerName,
            targetAnnotatorId,
            reviewedAt: new Date(),
            notes: notes?.trim() || null,
            overview: freshOverview,
          }
        );
        if (freshOverview) {
          io.to("role:ADMIN").emit("admin_overview_updated", freshOverview);
        }
      }
    } catch (sockErr) {
      console.warn("Socket broadcast error on review decision:", sockErr.message);
    }

    return res.status(200).json({
      message: `Image successfully marked as ${decision}.`,
      annotation,
    });
  } catch (error) {
    console.error("Save review decision error:", error);
    return res.status(500).json({ message: "Failed to save review decision." });
  }
}

/**
 * GET /api/images/revisions
 * Returns unresolved revision requests for the logged in annotator
 */
export async function getMyRevisionMessages(req, res) {
  try {
    const userId = req.user.userId;

    // 1. Fetch user assignments
    const assignments = await prisma.assignment.findMany({
      where: { assigneeId: userId },
      select: { startIndex: true, endIndex: true },
    });

    if (assignments.length === 0) {
      return res.status(200).json({ count: 0, revisions: [] });
    }

    const rangeConditions = assignments.map((a) => ({
      imageId: { gte: a.startIndex, lte: a.endIndex },
    }));

    // 2. Query annotations with status NEEDS_REVISION
    const revisions = await prisma.annotation.findMany({
      where: {
        status: "NEEDS_REVISION",
        OR: [
          { userId },
          ...rangeConditions,
        ],
      },
      include: {
        image: {
          select: { id: true, path: true, bookId: true },
        },
        reviewer: {
          select: { id: true, firstName: true, lastName: true, username: true },
        },
      },
      orderBy: { reviewedAt: "desc" },
    });

    const formatted = revisions.map((rev) => {
      const reviewerName = rev.reviewer
        ? `${rev.reviewer.firstName || ""} ${rev.reviewer.lastName || ""}`.trim() || rev.reviewer.username
        : "Peer Reviewer";

      return {
        id: rev.id,
        imageId: rev.imageId,
        bookId: rev.image?.bookId || "",
        reviewNotes: rev.reviewNotes || "",
        reviewedAt: rev.reviewedAt,
        reviewerName,
        status: rev.status,
      };
    });

    return res.status(200).json({
      count: formatted.length,
      revisions: formatted,
    });
  } catch (error) {
    console.error("Get revision messages error:", error);
    return res.status(500).json({ message: "Failed to fetch revision messages." });
  }
}

/**
 * PUT /api/images/original-content
 * Overwrites the stored original machine OCR text (image.content) for an image.
 * Permitted for ADMIN, or an annotator/reviewer assigned to the image range.
 */
export async function updateOriginalContent(req, res) {
  try {
    const { imageId, content } = req.body;
    const userId = req.user.userId;

    const imgId = parseInt(imageId, 10);
    if (isNaN(imgId)) {
      return res.status(400).json({ message: "Valid numeric imageId is required." });
    }

    if (typeof content !== "string") {
      return res.status(400).json({ message: "Original content must be a string." });
    }

    if (req.user.role !== "ADMIN") {
      const [annotatorAssignment, reviewerAssignment] = await Promise.all([
        prisma.assignment.findFirst({
          where: {
            assigneeId: userId,
            startIndex: { lte: imgId },
            endIndex: { gte: imgId },
          },
        }),
        prisma.reviewAssignment.findFirst({
          where: {
            reviewerId: userId,
            startIndex: { lte: imgId },
            endIndex: { gte: imgId },
          },
        }),
      ]);

      if (!annotatorAssignment && !reviewerAssignment) {
        return res.status(403).json({
          message: "Forbidden: You are not assigned to this image.",
        });
      }
    }

    const image = await prisma.image.findUnique({
      where: { id: imgId },
      select: { id: true },
    });

    if (!image) {
      return res.status(404).json({ message: "Image record not found." });
    }

    const updated = await prisma.image.update({
      where: { id: imgId },
      data: { content },
      select: { id: true, content: true },
    });

    res.status(200).json({
      message: "Original OCR content updated successfully.",
      imageId: updated.id,
      originalContent: updated.content ?? "",
    });

    // Notify assigned annotator, assigned reviewers, and admins in real-time
    setImmediate(async () => {
      try {
        const io = req.app.get("io");
        if (!io) return;

        const [assignments, reviewAssignments] = await Promise.all([
          prisma.assignment.findMany({
            where: { startIndex: { lte: imgId }, endIndex: { gte: imgId } },
            select: { assigneeId: true },
          }),
          prisma.reviewAssignment.findMany({
            where: { startIndex: { lte: imgId }, endIndex: { gte: imgId } },
            select: { reviewerId: true },
          }),
        ]);

        const targetRooms = new Set(["role:ADMIN"]);
        assignments.forEach((a) => {
          if (a.assigneeId) targetRooms.add(`user:${a.assigneeId}`);
        });
        reviewAssignments.forEach((r) => {
          if (r.reviewerId) targetRooms.add(`user:${r.reviewerId}`);
        });

        let emitter = io;
        targetRooms.forEach((room) => {
          emitter = emitter.to(room);
        });

        emitter.emit("original_content_updated", {
          imageId: updated.id,
          originalContent: updated.content ?? "",
          updatedBy: userId,
          timestamp: new Date(),
        });
      } catch (socketErr) {
        console.warn("Could not emit original_content_updated event:", socketErr.message);
      }
    });
  } catch (error) {
    console.error("Update original content error:", error);
    return res.status(500).json({ message: "Failed to update original OCR content." });
  }
}
