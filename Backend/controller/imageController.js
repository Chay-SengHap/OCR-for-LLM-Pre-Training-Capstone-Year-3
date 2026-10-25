import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { r2, bucketName } from "../config/r2.js";
import prisma from "../config/prisma.js";
import { getOverviewData, getAnnotatorsData } from "./adminController.js";

// In-memory cache for presigned URLs (key: image path, value: { url, expiresAt })
// Reuses the exact same URL string for 3.5 hours and sets ResponseCacheControl for 4h browser caching
const presignedUrlCache = new Map();

async function getStablePresignedUrl(imagePath) {
  const cached = presignedUrlCache.get(imagePath);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.url;
  }

  const command = new GetObjectCommand({
    Bucket: bucketName,
    Key: imagePath,
    ResponseCacheControl: "private, max-age=14400", // Instructs annotator browser to cache locally for 4h
  });

  const url = await getSignedUrl(r2, command, { expiresIn: 14400 }); // 4-hour token
  // Cache for 3.5 hours in server memory to ensure URLs are refreshed before 4h browser expiry
  presignedUrlCache.set(imagePath, {
    url,
    expiresAt: Date.now() + 3.5 * 60 * 60 * 1000,
  });
  return url;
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
          { annotation: { status: "COMPLETED" } },
        ],
      };
    } else if (filter === "unsaved") {
      whereCondition = {
        AND: [
          { OR: rangeConditions },
          {
            OR: [
              { annotation: null },
              { annotation: { status: { not: "COMPLETED" } } },
            ],
          },
        ],
      };
    } else {
      whereCondition = { OR: rangeConditions };
    }

    // Search filter
    let searchedIndex = null;
    if (search) {
      const indexMatch = search.match(/^(?:image\s*#?|#)?\s*(\d+)$/i);
      const exactIndex = indexMatch ? parseInt(indexMatch[1], 10) : null;
      searchedIndex = exactIndex;

      if (exactIndex !== null) {
        // Prioritize exact numeric Image ID match over loose content substring
        whereCondition = {
          AND: [whereCondition, { id: exactIndex }],
        };
      } else {
        const searchOr = [
          { path: { contains: search, mode: "insensitive" } },
          { bookId: { contains: search, mode: "insensitive" } },
          { content: { contains: search, mode: "insensitive" } },
        ];
        whereCondition = {
          AND: [whereCondition, { OR: searchOr }],
        };
      }
    }

    // 3. Parallelize all 4 database queries via Promise.all to eliminate sequential network waterfall
    const [totalAssigned, completedCount, totalFiltered, images] = await Promise.all([
      prisma.image.count({
        where: { OR: rangeConditions },
      }),
      prisma.annotation.count({
        where: {
          status: "COMPLETED",
          image: { OR: rangeConditions },
        },
      }),
      prisma.image.count({ where: whereCondition }),
      prisma.image.findMany({
        where: whereCondition,
        include: {
          annotation: true,
        },
        orderBy: { id: "asc" },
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

    // If an Admin saves an image that is assigned to an annotator, credit the assigned annotator
    if (req.user.role === "ADMIN") {
      const assignment = await prisma.assignment.findFirst({
        where: {
          startIndex: { lte: imgId },
          endIndex: { gte: imgId },
        },
      });
      if (assignment?.assigneeId) {
        userId = assignment.assigneeId;
      }
    } else {
      // Security Enforcement: Non-admins can strictly only save images within their assigned ranges
      const isAssigned = await prisma.assignment.findFirst({
        where: {
          assigneeId: userId,
          startIndex: { lte: imgId },
          endIndex: { gte: imgId },
        },
      });

      if (!isAssigned) {
        return res.status(403).json({
          message: "Forbidden: You are not assigned to annotate this image.",
        });
      }
    }

    // Verify image exists
    const image = await prisma.image.findUnique({
      where: { id: imgId },
      include: { annotation: true },
    });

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

    // Record history
    try {
      await prisma.annotationHistory.create({
        data: {
          annotationId: annotation.id,
          oldText: previousText,
          newText: correctedContent ?? "",
        },
      });
    } catch (historyErr) {
      console.warn("Could not write annotation history:", historyErr.message);
    }

    // Notify connected clients (e.g. Admin Dashboard) in real-time with updated stats
    try {
      const io = req.app.get("io");
      if (io) {
        const [freshOverview, freshAnnotators] = await Promise.all([
          getOverviewData().catch(() => null),
          getAnnotatorsData().catch(() => null),
        ]);

        io.emit("annotation_saved", {
          userId,
          imageId: imgId,
          status: status || "COMPLETED",
          overview: freshOverview,
          annotators: freshAnnotators,
          timestamp: new Date(),
        });
      }
    } catch (socketErr) {
      console.warn("Could not emit Socket.IO event:", socketErr.message);
    }

    return res.status(200).json({
      message: "Annotation saved successfully.",
      annotation,
    });
  } catch (error) {
    console.error("Save annotation error:", error);
    return res.status(500).json({ message: "Failed to save annotation." });
  }
}
