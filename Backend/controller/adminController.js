import path from "node:path";
import bcrypt from "bcryptjs";
import prisma from "../config/prisma.js";
import { invalidateUserAuthCache } from "../middleware/auth.js";

/**
 * Enforces a consistent strong password policy (>= 10 chars, upper, lower, digit/symbol).
 */
function validatePassword(password) {
  if (typeof password !== "string" || password.length < 10) {
    return "Password must be at least 10 characters long.";
  }
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[\d\W_]/.test(password)) {
    return "Password must include uppercase, lowercase, and at least one number or symbol.";
  }
  return null;
}
import { DeleteObjectsCommand } from "@aws-sdk/client-s3";
import { r2, bucketName } from "../config/r2.js";

const TOTAL_DATASET_IMAGES = 6000;

/**
 * GET /api/admin/overview
 * Returns top-level statistics and dataset progress
 */
/**
 * Data fetcher for overview metrics (used by API route and real-time broadcasts)
 */
export async function getOverviewData() {
  const [
    totalImagesInDb,
    imageBounds,
    completedOnlyCount,
    approvedCount,
    revisionCount,
    totalAnnotations,
    activeAnnotatorsCount,
    assignments,
  ] = await Promise.all([
    prisma.image.count(),
    prisma.image.aggregate({ _min: { id: true }, _max: { id: true } }),
    prisma.annotation.count({ where: { status: "COMPLETED" } }),
    prisma.annotation.count({ where: { status: "APPROVED" } }),
    prisma.annotation.count({ where: { status: "NEEDS_REVISION" } }),
    prisma.annotation.count(),
    prisma.user.count({ where: { role: "ANNOTATOR", isActive: true } }),
    prisma.assignment.findMany({
      include: {
        assignee: {
          select: { id: true, firstName: true, lastName: true, username: true }
        }
      }
    })
  ]);

  const totalImages = totalImagesInDb > 0 ? totalImagesInDb : TOTAL_DATASET_IMAGES;
  const minImageId = imageBounds._min?.id ?? 1;
  const maxImageId = imageBounds._max?.id ?? (totalImagesInDb > 0 ? totalImagesInDb : TOTAL_DATASET_IMAGES);
  const completedImages = completedOnlyCount + approvedCount;
  const pendingImages = Math.max(0, totalImages - completedImages);
  const overallProgress = totalImages > 0 ? Number(((completedImages / totalImages) * 100).toFixed(1)) : 0;

  // Review statistics
  const reviewedImages = approvedCount;
  const reviewedTotal = approvedCount + revisionCount;
  const reviewedProgress = completedImages > 0
    ? Number(((approvedCount / completedImages) * 100).toFixed(1))
    : 0;

  return {
    totalImages,
    totalImagesInDb,
    minImageId,
    maxImageId,
    completedImages,
    pendingImages,
    activeAnnotators: activeAnnotatorsCount,
    overallProgress,
    totalAssignments: assignments.length,
    reviewedImages,
    approvedImages: approvedCount,
    revisionImages: revisionCount,
    reviewedTotal,
    reviewedProgress,
  };
}

/**
 * GET /api/admin/overview
 * Returns top-level statistics and dataset progress
 */
export async function getOverview(req, res) {
  try {
    const data = await getOverviewData();
    return res.status(200).json(data);
  } catch (error) {
    console.error("Admin overview error:", error);
    return res.status(500).json({ message: "Failed to fetch admin overview statistics." });
  }
}

/**
 * Data fetcher for annotators list with progress stats
 */
export async function getAnnotatorsData() {
  const annotators = await prisma.user.findMany({
    where: { role: "ANNOTATOR" },
    select: {
      id: true,
      username: true,
      email: true,
      firstName: true,
      lastName: true,
      isActive: true,
      createdAt: true,
      receivedAssignments: {
        select: {
          id: true,
          startIndex: true,
          endIndex: true,
          createdAt: true,
        },
        orderBy: { startIndex: "asc" }
      },
      _count: {
        select: {
          annotations: true,
        }
      }
    },
    orderBy: { createdAt: "desc" }
  });

  // Compute range and completed stats for each annotator
  return await Promise.all(
    annotators.map(async (u) => {
      // Total assigned images across all their assignments
      let totalAssigned = 0;
      const rangeConditions = [];
      const ranges = u.receivedAssignments.map((a) => {
        const count = a.endIndex - a.startIndex + 1;
        totalAssigned += count;
        rangeConditions.push({ imageId: { gte: a.startIndex, lte: a.endIndex } });
        return `${a.startIndex}–${a.endIndex}`;
      });

      // Count annotations that are COMPLETED either by this user or within their assigned ranges
      const completedCount = await prisma.annotation.count({
        where: {
          status: { in: ["COMPLETED", "APPROVED"] },
          OR: [
            { userId: u.id },
            ...(rangeConditions.length > 0 ? rangeConditions : []),
          ],
        },
      });

      const remaining = Math.max(0, totalAssigned - completedCount);
      const progress = totalAssigned > 0 
        ? Number(((completedCount / totalAssigned) * 100).toFixed(1)) 
        : 0;

      let status = "NOT_STARTED";
      if (completedCount >= totalAssigned && totalAssigned > 0) {
        status = "COMPLETED";
      } else if (completedCount > 0) {
        status = "IN_PROGRESS";
      }

      return {
        id: u.id,
        name: `${u.firstName} ${u.lastName}`.trim() || u.username,
        username: u.username,
        email: u.email,
        isActive: u.isActive,
        assignedRange: ranges.length > 0 ? ranges.join(", ") : "None",
        assignments: u.receivedAssignments,
        assignedCount: totalAssigned,
        completedCount,
        remainingCount: remaining,
        progress,
        status,
        createdAt: u.createdAt,
      };
    })
  );
}

/**
 * GET /api/admin/annotators
 * Returns list of annotators with their progress and assigned ranges
 */
export async function getAnnotators(req, res) {
  try {
    const formatted = await getAnnotatorsData();
    return res.status(200).json({ annotators: formatted });
  } catch (error) {
    console.error("Admin annotators error:", error);
    return res.status(500).json({ message: "Failed to fetch annotators." });
  }
}

/**
 * GET /api/admin/annotators/for-review
 * Returns annotator accounts with review metrics for admin review selection
 */
export async function getAnnotatorsForReview(req, res) {
  try {
    const annotators = await prisma.user.findMany({
      where: { role: "ANNOTATOR" },
      select: {
        id: true,
        username: true,
        email: true,
        firstName: true,
        lastName: true,
        isActive: true,
        receivedAssignments: {
          select: {
            id: true,
            startIndex: true,
            endIndex: true,
          },
          orderBy: { startIndex: "asc" },
        },
      },
      orderBy: { firstName: "asc" },
    });

    const enriched = await Promise.all(
      annotators.map(async (ann) => {
        let totalAssigned = 0;
        const rangeConditions = [];
        const ranges = ann.receivedAssignments.map((a) => {
          totalAssigned += (a.endIndex - a.startIndex + 1);
          rangeConditions.push({ imageId: { gte: a.startIndex, lte: a.endIndex } });
          return `${a.startIndex}–${a.endIndex}`;
        });

        const annotatorFilter = {
          OR: [
            { userId: ann.id },
            ...(rangeConditions.length > 0 ? rangeConditions : []),
          ],
        };

        const [toReviewCount, approvedCount, needsRevisionCount] = await Promise.all([
          prisma.annotation.count({
            where: {
              ...annotatorFilter,
              status: "COMPLETED",
            },
          }),
          prisma.annotation.count({
            where: {
              ...annotatorFilter,
              status: "APPROVED",
            },
          }),
          prisma.annotation.count({
            where: {
              ...annotatorFilter,
              status: "NEEDS_REVISION",
            },
          }),
        ]);

        const totalCompleted = toReviewCount + approvedCount;
        const remaining = Math.max(0, totalAssigned - totalCompleted);
        const progress = totalAssigned > 0 
          ? Number(((totalCompleted / totalAssigned) * 100).toFixed(1)) 
          : 0;

        return {
          id: ann.id,
          name: `${ann.firstName} ${ann.lastName}`.trim() || ann.username,
          username: ann.username,
          email: ann.email,
          isActive: ann.isActive,
          assignedRange: ranges.length > 0 ? ranges.join(", ") : "None",
          assignedCount: totalAssigned,
          toReviewCount,
          approvedCount,
          needsRevisionCount,
          totalCompleted,
          remainingCount: remaining,
          progress,
        };
      })
    );

    // Sort by toReviewCount descending so annotators with pending reviews appear first
    enriched.sort((a, b) => b.toReviewCount - a.toReviewCount || b.totalCompleted - a.totalCompleted);

    return res.status(200).json({ annotators: enriched });
  } catch (error) {
    console.error("Get annotators for review error:", error);
    return res.status(500).json({ message: "Failed to fetch annotators for review." });
  }
}

/**
 * POST /api/admin/annotators
 * Create a new annotator account
 */
export async function createAnnotator(req, res) {
  try {
    const { firstName, lastName, email, username, password, isActive = true } = req.body;

    if (!email || !username || !password || !firstName) {
      return res.status(400).json({ message: "First name, username, email, and password are required." });
    }

    const passwordError = validatePassword(password);
    if (passwordError) {
      return res.status(400).json({ message: passwordError });
    }

    // Check unique email/username
    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ email }, { username }]
      }
    });

    if (existing) {
      return res.status(409).json({ message: "An account with that email or username already exists." });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        firstName,
        lastName: lastName || "",
        email,
        username,
        passwordHash,
        role: "ANNOTATOR",
        isActive: Boolean(isActive),
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        username: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
      }
    });

    return res.status(201).json({ message: "Annotator created successfully.", user });
  } catch (error) {
    console.error("Create annotator error:", error);
    return res.status(500).json({ message: "Internal server error creating annotator." });
  }
}

/**
 * PATCH /api/admin/annotators/:id
 * Update annotator details or toggle active status
 */
export async function updateAnnotator(req, res) {
  try {
    const { id } = req.params;
    const { firstName, lastName, email, isActive, password } = req.body;

    let passwordHash = undefined;
    if (password && password.trim().length > 0) {
      const passwordError = validatePassword(password);
      if (passwordError) {
        return res.status(400).json({ message: passwordError });
      }
      passwordHash = await bcrypt.hash(password, 10);
    }

    const updated = await prisma.user.update({
      where: { id },
      data: {
        ...(firstName !== undefined && { firstName }),
        ...(lastName !== undefined && { lastName }),
        ...(email !== undefined && { email }),
        ...(isActive !== undefined && { isActive: Boolean(isActive) }),
        ...(passwordHash !== undefined && { passwordHash }),
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        username: true,
        isActive: true,
      }
    });

    invalidateUserAuthCache(id);
    return res.status(200).json({ message: "Annotator updated successfully.", user: updated });
  } catch (error) {
    console.error("Update annotator error:", error);
    return res.status(500).json({ message: "Failed to update annotator." });
  }
}

/**
 * DELETE /api/admin/annotators/:id
 * Safely deletes an annotator ONLY if they have zero assignments, review assignments, and annotations.
 */
export async function deleteAnnotator(req, res) {
  try {
    const { id } = req.params;

    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        role: true,
        _count: {
          select: {
            receivedAssignments: true,
            createdAssignments: true,
            annotations: true,
            annotationsReviewed: true,
            peerReviewsToConduct: true,
            peerReviewsReceived: true,
            peerReviewsCreated: true,
          },
        },
      },
    });

    if (!user) {
      return res.status(404).json({ message: "Annotator not found." });
    }

    if (user.role !== "ANNOTATOR" || user.id === req.user.userId) {
      return res.status(403).json({ message: "Only annotator accounts can be deleted." });
    }

    const c = user._count;
    const hasAssignments =
      c.receivedAssignments > 0 ||
      c.createdAssignments > 0 ||
      c.peerReviewsToConduct > 0 ||
      c.peerReviewsReceived > 0 ||
      c.peerReviewsCreated > 0;
    const hasWork = c.annotations > 0 || c.annotationsReviewed > 0;

    if (hasAssignments || hasWork) {
      return res.status(409).json({
        message: "Cannot delete an annotator with existing assignments or annotations. Deactivate the account instead.",
      });
    }

    await prisma.user.delete({ where: { id } });
    invalidateUserAuthCache(id);

    return res.status(200).json({ message: "Annotator deleted successfully." });
  } catch (error) {
    console.error("Delete annotator error:", error);
    return res.status(500).json({ message: "Failed to delete annotator." });
  }
}

/**
 * GET /api/admin/assignments
 * List all range assignments
 */
/**
 * Helper: Find continuous unassigned image ranges in the database
 */
async function computeAvailableImageRanges() {
  const [allImages, assignments] = await Promise.all([
    prisma.image.findMany({ select: { id: true }, orderBy: { id: 'asc' } }),
    prisma.assignment.findMany({ select: { startIndex: true, endIndex: true } }),
  ]);

  if (allImages.length === 0) {
    return {
      minId: null,
      maxId: null,
      totalExisting: 0,
      totalUnassigned: 0,
      ranges: []
    };
  }

  const minId = allImages[0].id;
  const maxId = allImages[allImages.length - 1].id;

  const unassignedImages = allImages.filter(img => {
    return !assignments.some(a => img.id >= a.startIndex && img.id <= a.endIndex);
  });

  const ranges = [];
  if (unassignedImages.length > 0) {
    let segStart = unassignedImages[0].id;
    let prev = unassignedImages[0].id;
    let count = 1;

    for (let i = 1; i < unassignedImages.length; i++) {
      const curr = unassignedImages[i].id;
      if (curr === prev + 1) {
        prev = curr;
        count++;
      } else {
        ranges.push({ start: segStart, end: prev, count });
        segStart = curr;
        prev = curr;
        count = 1;
      }
    }
    ranges.push({ start: segStart, end: prev, count });
  }

  return {
    minId,
    maxId,
    totalExisting: allImages.length,
    totalUnassigned: unassignedImages.length,
    ranges
  };
}

/**
 * GET /api/admin/assignments/available-ranges
 * Returns available existing image ranges that are not yet assigned to any annotator
 */
export async function getAvailableRanges(req, res) {
  try {
    const data = await computeAvailableImageRanges();
    return res.status(200).json(data);
  } catch (error) {
    console.error('Get available ranges error:', error);
    return res.status(500).json({ message: 'Failed to compute available image ranges.' });
  }
}

export async function getAssignments(req, res) {
  try {
    const assignments = await prisma.assignment.findMany({
      include: {
        assignee: {
          select: { id: true, firstName: true, lastName: true, username: true, email: true }
        },
        creator: {
          select: { id: true, firstName: true, lastName: true, username: true }
        }
      },
      orderBy: { startIndex: "asc" }
    });

    // Detect overlaps
    const withOverlapInfo = assignments.map((curr) => {
      const overlappingWith = assignments.filter((other) => {
        if (other.id === curr.id) return false;
        return (
          curr.startIndex <= other.endIndex &&
          curr.endIndex >= other.startIndex
        );
      });

      const assigneeName = curr.assignee
        ? `${curr.assignee.firstName} ${curr.assignee.lastName}`.trim() || curr.assignee.username
        : "Unassigned";

      return {
        ...curr,
        assigneeName,
        isOverlapping: overlappingWith.length > 0,
        overlappingAssignments: overlappingWith.map((o) => ({
          id: o.id,
          range: `${o.startIndex}–${o.endIndex}`,
          assigneeName: o.assignee ? `${o.assignee.firstName} ${o.assignee.lastName}`.trim() || o.assignee.username : "Unassigned",
        }))
      };
    });

    return res.status(200).json({ assignments: withOverlapInfo });
  } catch (error) {
    console.error("Get assignments error:", error);
    return res.status(500).json({ message: "Failed to fetch assignments." });
  }
}

/**
 * POST /api/admin/assignments
 * Create a new image range assignment
 */
export async function createAssignment(req, res) {
  try {
    const { assigneeId, startIndex, endIndex, confirmOverlap = false } = req.body;

    const start = parseInt(startIndex, 10);
    const end = parseInt(endIndex, 10);

    const imageBounds = await prisma.image.aggregate({ _min: { id: true }, _max: { id: true } });
    const minDatasetImageId = imageBounds._min?.id ?? 1;
    const maxDatasetImageId = imageBounds._max?.id ?? TOTAL_DATASET_IMAGES;

    // Validation
    if (isNaN(start) || isNaN(end)) {
      return res.status(400).json({ message: "Start index and end index must be valid integers." });
    }
    if (start < minDatasetImageId) {
      return res.status(400).json({ message: `Start index must be at least ${minDatasetImageId}.` });
    }
    if (end > maxDatasetImageId) {
      return res.status(400).json({ message: `End index cannot exceed maximum image ID (${maxDatasetImageId}).` });
    }
    if (start > end) {
      return res.status(400).json({ message: "Start index must be less than or equal to end index." });
    }

    // Verify assignee exists
    const assignee = await prisma.user.findUnique({
      where: { id: assigneeId }
    });
    if (!assignee) {
      return res.status(404).json({ message: "Annotator user not found." });
    }

    // Verify that requested images actually exist in the database (prevent assigning deleted or empty ranges)
    const existingImagesCount = await prisma.image.count({
      where: { id: { gte: start, lte: end } }
    });
    const expectedCount = end - start + 1;

    if (existingImagesCount === 0) {
      const avail = await computeAvailableImageRanges();
      const topSuggestions = avail.ranges.slice(0, 3).map(r => '#' + r.start + '–#' + r.end + ' (' + r.count + ' images)').join(', ');
      return res.status(400).json({
        message: 'No images exist in range ' + start + '–' + end + ' (they may have been deleted). Available ranges: ' + (topSuggestions || 'None') + '.',
        code: "RANGE_DOES_NOT_EXIST",
        availableRanges: avail.ranges
      });
    }

    if (existingImagesCount < expectedCount) {
      const missingCount = expectedCount - existingImagesCount;
      const avail = await computeAvailableImageRanges();
      const topSuggestions = avail.ranges.slice(0, 3).map(r => '#' + r.start + '–#' + r.end + ' (' + r.count + ' images)').join(', ');
      return res.status(400).json({
        message: 'Range ' + start + '–' + end + ' only contains ' + existingImagesCount + ' valid images (' + missingCount + ' missing/deleted). Available continuous ranges: ' + (topSuggestions || 'None') + '.',
        code: "RANGE_INCOMPLETE",
        existingCount: existingImagesCount,
        missingCount,
        availableRanges: avail.ranges
      });
    }

    // Check for overlaps with other existing assignments (strict disallow: cannot assign indices already assigned to others)
    const existingOverlaps = await prisma.assignment.findMany({
      where: {
        AND: [
          { startIndex: { lte: end } },
          { endIndex: { gte: start } },
        ]
      },
      include: {
        assignee: {
          select: { firstName: true, lastName: true, username: true }
        }
      }
    });

    if (existingOverlaps.length > 0) {
      const overlapDetails = existingOverlaps
        .map(o => `Images ${o.startIndex}–${o.endIndex} (${(o.assignee?.firstName + " " + (o.assignee?.lastName || "")).trim() || o.assignee?.username})`)
        .join(", ");
      return res.status(409).json({
        message: `Indices already assigned to another annotator: ${overlapDetails}. Overlapping index ranges cannot be assigned.`,
        overlaps: existingOverlaps.map(o => ({
          id: o.id,
          range: `${o.startIndex}–${o.endIndex}`,
          assignee: `${o.assignee?.firstName} ${o.assignee?.lastName}`.trim() || o.assignee?.username
        }))
      });
    }

    // Create assignment
    const assignment = await prisma.assignment.create({
      data: {
        startIndex: start,
        endIndex: end,
        assigneeId,
        creatorId: req.user.userId,
      },
      include: {
        assignee: {
          select: { id: true, firstName: true, lastName: true, username: true }
        }
      }
    });

    try {
      const io = req.app.get("io");
      if (io) {
        io.to("role:ADMIN")
          .to(`user:${assignment.assigneeId}`)
          .emit("assignment_created", {
            id: assignment.id,
            assigneeId: assignment.assigneeId,
            startIndex: assignment.startIndex,
            endIndex: assignment.endIndex,
          });
      }
    } catch (sockErr) {
      console.warn("Socket.io emit error on assignment creation:", sockErr.message);
    }

    return res.status(201).json({
      message: "Image range assigned successfully.",
      assignment: {
        ...assignment,
        assigneeName: `${assignment.assignee.firstName} ${assignment.assignee.lastName}`.trim() || assignment.assignee.username
      },
    });
  } catch (error) {
    console.error("Create assignment error:", error);
    return res.status(500).json({ message: "Failed to create assignment." });
  }
}

/**
 * PATCH /api/admin/assignments/:id
 * Edit an existing image range assignment
 */
export async function updateAssignment(req, res) {
  try {
    const { id } = req.params;
    const { startIndex, endIndex, assigneeId } = req.body;

    const start = parseInt(startIndex, 10);
    const end = parseInt(endIndex, 10);

    const imageBounds = await prisma.image.aggregate({ _min: { id: true }, _max: { id: true } });
    const minDatasetImageId = imageBounds._min?.id ?? 1;
    const maxDatasetImageId = imageBounds._max?.id ?? TOTAL_DATASET_IMAGES;

    if (isNaN(start) || isNaN(end)) {
      return res.status(400).json({ message: "Start index and end index must be valid integers." });
    }
    if (start < minDatasetImageId) {
      return res.status(400).json({ message: `Start index must be at least ${minDatasetImageId}.` });
    }
    if (end > maxDatasetImageId) {
      return res.status(400).json({ message: `End index cannot exceed maximum image ID (${maxDatasetImageId}).` });
    }
    if (start > end) {
      return res.status(400).json({ message: "Start index must be less than or equal to end index." });
    }

    // Verify that requested images actually exist in the database (prevent editing into deleted or empty ranges)
    const existingImagesCount = await prisma.image.count({
      where: { id: { gte: start, lte: end } }
    });
    const expectedCount = end - start + 1;

    if (existingImagesCount === 0) {
      const avail = await computeAvailableImageRanges();
      const topSuggestions = avail.ranges.slice(0, 3).map(r => `#${r.start}–#${r.end} (${r.count} images)`).join(", ");
      return res.status(400).json({
        message: `No images exist in range ${start}–${end} (they may have been deleted). Available ranges: ${topSuggestions || "None"}.`,
        code: "RANGE_DOES_NOT_EXIST",
        availableRanges: avail.ranges
      });
    }

    if (existingImagesCount < expectedCount) {
      const missingCount = expectedCount - existingImagesCount;
      const avail = await computeAvailableImageRanges();
      const topSuggestions = avail.ranges.slice(0, 3).map(r => `#${r.start}–#${r.end} (${r.count} images)`).join(", ");
      return res.status(400).json({
        message: `Range ${start}–${end} only contains ${existingImagesCount} valid images (${missingCount} missing/deleted). Available continuous ranges: ${topSuggestions || "None"}.`,
        code: "RANGE_INCOMPLETE",
        existingCount: existingImagesCount,
        missingCount,
        availableRanges: avail.ranges
      });
    }

    const currentAssignment = await prisma.assignment.findUnique({
      where: { id }
    });
    if (!currentAssignment) {
      return res.status(404).json({ message: "Assignment not found." });
    }

    // Check for overlaps with other assignments excluding this one
    const otherOverlaps = await prisma.assignment.findMany({
      where: {
        AND: [
          { id: { not: id } },
          { startIndex: { lte: end } },
          { endIndex: { gte: start } },
        ]
      },
      include: {
        assignee: {
          select: { firstName: true, lastName: true, username: true }
        }
      }
    });

    if (otherOverlaps.length > 0) {
      const overlapDetails = otherOverlaps
        .map(o => `Images ${o.startIndex}–${o.endIndex} (${(o.assignee?.firstName + " " + (o.assignee?.lastName || "")).trim() || o.assignee?.username})`)
        .join(", ");
      return res.status(409).json({
        message: `Indices already assigned to another annotator: ${overlapDetails}. Overlapping index ranges cannot be assigned.`,
        overlaps: otherOverlaps.map(o => ({
          id: o.id,
          range: `${o.startIndex}–${o.endIndex}`,
          assignee: `${o.assignee?.firstName} ${o.assignee?.lastName}`.trim() || o.assignee?.username
        }))
      });
    }

    const updated = await prisma.assignment.update({
      where: { id },
      data: {
        startIndex: start,
        endIndex: end,
        ...(assigneeId && { assigneeId }),
      },
      include: {
        assignee: {
          select: { id: true, firstName: true, lastName: true, username: true }
        }
      }
    });

    try {
      const io = req.app.get("io");
      if (io) {
        io.to("role:ADMIN")
          .to(`user:${updated.assigneeId}`)
          .emit("assignment_updated", {
            id: updated.id,
            assigneeId: updated.assigneeId,
            startIndex: updated.startIndex,
            endIndex: updated.endIndex,
          });
      }
    } catch (sockErr) {
      console.warn("Socket.io emit error on assignment update:", sockErr.message);
    }

    return res.status(200).json({
      message: "Assignment updated successfully.",
      assignment: updated
    });
  } catch (error) {
    console.error("Update assignment error:", error);
    return res.status(500).json({ message: "Failed to update assignment." });
  }
}

/**
 * DELETE /api/admin/assignments/:id
 * Delete an assignment
 */
export async function deleteAssignment(req, res) {
  try {
    const { id } = req.params;
    const existing = await prisma.assignment.findUnique({
      where: { id },
      select: { id: true, assigneeId: true },
    });
    await prisma.assignment.delete({ where: { id } });

    try {
      const io = req.app.get("io");
      if (io) {
        const target = io.to("role:ADMIN");
        (existing?.assigneeId ? target.to(`user:${existing.assigneeId}`) : target).emit(
          "assignment_deleted",
          { id, assigneeId: existing?.assigneeId }
        );
      }
    } catch (sockErr) {
      console.warn("Socket.io emit error on assignment deletion:", sockErr.message);
    }

    return res.status(200).json({ message: "Assignment deleted successfully." });
  } catch (error) {
    console.error("Delete assignment error:", error);
    return res.status(500).json({ message: "Failed to delete assignment." });
  }
}

/**
 * GET /api/admin/export-jsonl
 * Export Khmer OCR ground truth annotations as standardized JSONL for LLM/VLM pre-training.
 * Attributes: book_id, path, content, corrected_output
 */
export async function exportJsonl(req, res) {
  try {
    const { annotatorId, reviewerId, status = "COMPLETED", deduplicate = "false" } = req.query;

    const where = {};
    if (status === "APPROVED" || status === "REVIEWER_APPROVED" || status === "REVIEWED") {
      where.status = "APPROVED";
    } else if (status === "COMPLETED" || status === "ANNOTATOR_SAVED") {
      where.status = "COMPLETED";
    } else if (status && status !== "ALL") {
      where.status = status;
    }

    if (annotatorId && annotatorId !== "ALL") where.userId = annotatorId;
    if (reviewerId && reviewerId !== "ALL") where.reviewerId = reviewerId;

    // Single optimized query joining Image
    const annotations = await prisma.annotation.findMany({
      where,
      include: {
        image: true,
      },
      orderBy: { imageId: "asc" },
    });

    let records = [];
    for (const ann of annotations) {
      if (!ann.image) continue;

      const rawPath = ann.image.path || "";
      const fileName = path.basename(rawPath);
      const normalizedPath = `./images/${fileName}`;

      const rawContent = ann.image.content || "";
      // Fallback rule: if correctedContent is empty/null, use original content (no trimming/stripping)
      const correctedOutput =
        ann.correctedContent !== null &&
        ann.correctedContent !== undefined &&
        ann.correctedContent !== ""
          ? ann.correctedContent
          : rawContent;

      records.push({
        _imageId: ann.imageId,
        book_id: ann.image.bookId || "",
        path: normalizedPath,
        content: rawContent,
        corrected_output: correctedOutput,
      });
    }

    // Deduplicate by image ID if requested
    if (deduplicate === "true") {
      const seen = new Set();
      records = records.filter((r) => {
        if (seen.has(r._imageId)) return false;
        seen.add(r._imageId);
        return true;
      });
    }

    // Remove internal tracking field before emitting JSONL
    const finalRecords = records.map(({ _imageId, ...record }) => record);

    // Convert to JSONL string with one JSON per line (UTF-8)
    const jsonlContent = finalRecords.map((r) => JSON.stringify(r)).join("\n");

    const dateStr = new Date().toISOString().slice(0, 10);
    const fileSuffix =
      status === "APPROVED" || status === "REVIEWER_APPROVED" || status === "REVIEWED"
        ? "reviewer_approved"
        : status === "COMPLETED" || status === "ANNOTATOR_SAVED"
        ? "annotator_saved"
        : "all";
    res.setHeader("Content-Type", "application/x-jsonlines; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="khmer_ocr_${fileSuffix}_${dateStr}.jsonl"`
    );

    return res.status(200).send(jsonlContent);
  } catch (error) {
    console.error("Export JSONL error:", error);
    return res.status(500).json({ message: "Failed to export JSONL data." });
  }
}

/**
 * GET /api/admin/reviews/eligible
 * Returns completed batches per annotator that are eligible for optional peer review
 */
export async function getReviewEligible(req, res) {
  try {
    const annotators = await prisma.user.findMany({
      where: { role: "ANNOTATOR", isActive: true },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        username: true,
        email: true,
        receivedAssignments: {
          select: { id: true, startIndex: true, endIndex: true },
          orderBy: { startIndex: "asc" },
        },
      },
    });

    const activeReviews = await prisma.reviewAssignment.findMany({
      select: { startIndex: true, endIndex: true, annotatorId: true, reviewerId: true },
    });

    const eligibleBatches = [];

    for (const ann of annotators) {
      for (const asgn of ann.receivedAssignments) {
        const completedCount = await prisma.annotation.count({
          where: {
            imageId: { gte: asgn.startIndex, lte: asgn.endIndex },
            userId: ann.id,
            status: { in: ["COMPLETED", "APPROVED", "NEEDS_REVISION"] },
          },
        });

        const totalInRange = asgn.endIndex - asgn.startIndex + 1;

        const overlappingReviews = activeReviews.filter(
          (r) =>
            r.annotatorId === ann.id &&
            r.startIndex <= asgn.endIndex &&
            r.endIndex >= asgn.startIndex
        );

        const isFullyReviewed = overlappingReviews.some(
          (r) => r.startIndex <= asgn.startIndex && r.endIndex >= asgn.endIndex
        );

        eligibleBatches.push({
          assignmentId: asgn.id,
          annotatorId: ann.id,
          annotatorName: `${ann.firstName} ${ann.lastName}`.trim() || ann.username,
          username: ann.username,
          startIndex: asgn.startIndex,
          endIndex: asgn.endIndex,
          totalImages: totalInRange,
          completedCount,
          isCompleted: completedCount > 0,
          isFullyReviewed,
          reviewedRanges: overlappingReviews.map((r) => `${r.startIndex}–${r.endIndex}`),
        });
      }
    }

    return res.status(200).json({ eligibleBatches });
  } catch (error) {
    console.error("Get review eligible batches error:", error);
    return res.status(500).json({ message: "Failed to fetch review-eligible batches." });
  }
}

/**
 * GET /api/admin/reviews
 * Returns list of all review assignments with detailed progress
 */
export async function getReviewAssignments(req, res) {
  try {
    const assignments = await prisma.reviewAssignment.findMany({
      include: {
        annotator: {
          select: { id: true, firstName: true, lastName: true, username: true, email: true },
        },
        reviewer: {
          select: { id: true, firstName: true, lastName: true, username: true, email: true },
        },
        creator: {
          select: { id: true, firstName: true, lastName: true, username: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const enriched = await Promise.all(
      assignments.map(async (curr) => {
        const total = curr.endIndex - curr.startIndex + 1;

        const approvedCount = await prisma.annotation.count({
          where: {
            imageId: { gte: curr.startIndex, lte: curr.endIndex },
            status: "APPROVED",
          },
        });

        const revisionCount = await prisma.annotation.count({
          where: {
            imageId: { gte: curr.startIndex, lte: curr.endIndex },
            status: "NEEDS_REVISION",
          },
        });

        const reviewedTotal = approvedCount + revisionCount;
        const pendingCount = Math.max(0, total - reviewedTotal);
        const progress = total > 0 ? Number(((reviewedTotal / total) * 100).toFixed(1)) : 0;

        const annotatorName = curr.annotator
          ? `${curr.annotator.firstName} ${curr.annotator.lastName}`.trim() || curr.annotator.username
          : "Unknown";

        const reviewerName = curr.reviewer
          ? `${curr.reviewer.firstName} ${curr.reviewer.lastName}`.trim() || curr.reviewer.username
          : "Unknown";

        return {
          id: curr.id,
          startIndex: curr.startIndex,
          endIndex: curr.endIndex,
          totalImages: total,
          status: curr.status,
          createdAt: curr.createdAt,
          annotatorId: curr.annotatorId,
          annotatorName,
          annotatorUsername: curr.annotator?.username,
          reviewerId: curr.reviewerId,
          reviewerName,
          reviewerUsername: curr.reviewer?.username,
          approvedCount,
          revisionCount,
          pendingCount,
          progress,
          creatorName: curr.creator
            ? `${curr.creator.firstName} ${curr.creator.lastName}`.trim() || curr.creator.username
            : "Admin",
        };
      })
    );

    return res.status(200).json({ reviewAssignments: enriched });
  } catch (error) {
    console.error("Get review assignments error:", error);
    return res.status(500).json({ message: "Failed to fetch review assignments." });
  }
}

/**
 * POST /api/admin/reviews
 * Assign an annotator to review another annotator's completed work
 * Strictly enforces NO DUPLICATE REVIEW INDICES and NO SELF-REVIEW
 */
export async function createReviewAssignment(req, res) {
  try {
    const { annotatorId, reviewerId, startIndex, endIndex } = req.body;

    const start = parseInt(startIndex, 10);
    const end = parseInt(endIndex, 10);

    if (isNaN(start) || isNaN(end)) {
      return res.status(400).json({ message: "Start and End index must be valid integers." });
    }
    if (start < 1) {
      return res.status(400).json({ message: "Start index must be at least 1." });
    }
    if (start > end) {
      return res.status(400).json({ message: "Start index must be less than or equal to end index." });
    }

    // Strict Self-Review Prevention
    if (annotatorId === reviewerId) {
      return res.status(400).json({ message: "Self-review is strictly forbidden. An annotator cannot review their own work." });
    }

    const [targetAnnotator, assignedReviewer] = await Promise.all([
      prisma.user.findUnique({ where: { id: annotatorId } }),
      prisma.user.findUnique({ where: { id: reviewerId } }),
    ]);

    if (!targetAnnotator || !targetAnnotator.isActive) {
      return res.status(404).json({ message: "Target annotator not found or is inactive." });
    }
    if (!assignedReviewer || !assignedReviewer.isActive) {
      return res.status(404).json({ message: "Assigned reviewer not found or is inactive." });
    }

    // Verify the target annotator actually has this range assigned
    const targetAssignment = await prisma.assignment.findFirst({
      where: {
        assigneeId: annotatorId,
        startIndex: { lte: start },
        endIndex: { gte: end },
      },
    });

    if (!targetAssignment) {
      return res.status(400).json({
        message: `The selected index range (${start}–${end}) is not within ${targetAnnotator.firstName || targetAnnotator.username}'s assigned boundaries.`,
      });
    }

    // Strict Non-Duplicate Review Index Enforcement
    const existingReviewOverlap = await prisma.reviewAssignment.findFirst({
      where: {
        AND: [
          { startIndex: { lte: end } },
          { endIndex: { gte: start } },
        ],
      },
      include: {
        reviewer: { select: { firstName: true, lastName: true, username: true } },
      },
    });

    if (existingReviewOverlap) {
      const reviewerName =
        `${existingReviewOverlap.reviewer?.firstName || ""} ${existingReviewOverlap.reviewer?.lastName || ""}`.trim() ||
        existingReviewOverlap.reviewer?.username ||
        "another reviewer";
      return res.status(409).json({
        message: `Indices ${existingReviewOverlap.startIndex}–${existingReviewOverlap.endIndex} are already assigned for review to ${reviewerName}. Duplicate review indices are not permitted.`,
      });
    }

    // Create Review Assignment
    const reviewAssignment = await prisma.reviewAssignment.create({
      data: {
        startIndex: start,
        endIndex: end,
        annotatorId,
        reviewerId,
        creatorId: req.user.userId,
        status: "ACTIVE",
      },
      include: {
        annotator: { select: { id: true, firstName: true, lastName: true, username: true } },
        reviewer: { select: { id: true, firstName: true, lastName: true, username: true } },
      },
    });

    try {
      const io = req.app.get("io");
      if (io) {
        io.to("role:ADMIN")
          .to("role:REVIEWER")
          .to(`user:${reviewerId}`)
          .to(`user:${annotatorId}`)
          .emit("review_assignment_created", {
            id: reviewAssignment.id,
            reviewerId,
            annotatorId,
            startIndex: start,
            endIndex: end,
          });
      }
    } catch (sockErr) {
      console.warn("Socket.io emit error on review creation:", sockErr.message);
    }

    return res.status(201).json({
      message: "Review assignment created successfully.",
      reviewAssignment,
    });
  } catch (error) {
    console.error("Create review assignment error:", error);
    return res.status(500).json({ message: "Failed to create review assignment." });
  }
}

/**
 * DELETE /api/admin/reviews/:id
 * Remove a review assignment
 */
export async function deleteReviewAssignment(req, res) {
  try {
    const { id } = req.params;

    const existing = await prisma.reviewAssignment.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ message: "Review assignment not found." });
    }

    await prisma.reviewAssignment.delete({ where: { id } });

    try {
      const io = req.app.get("io");
      if (io) {
        io.to("role:ADMIN")
          .to("role:REVIEWER")
          .to(`user:${existing.reviewerId}`)
          .to(`user:${existing.annotatorId}`)
          .emit("review_assignment_deleted", { id });
      }
    } catch (sockErr) {
      console.warn("Socket emit error on review deletion:", sockErr.message);
    }

    return res.status(200).json({ message: "Review assignment removed successfully." });
  } catch (error) {
    console.error("Delete review assignment error:", error);
    return res.status(500).json({ message: "Failed to delete review assignment." });
  }
}

/**
 * DELETE /api/admin/images/delete-range
 * Permanently delete images in range [start, end] with full cascade to:
 * 1. Cloudflare R2 bucket files
 * 2. Database annotations and history (via cascade)
 * 3. Empty orphan assignments
 * 4. Auto sequence restart if database is completely empty
 */
export async function deleteImageRange(req, res) {
  try {
    const startIndex = req.body?.startIndex ?? req.query?.startIndex;
    const endIndex = req.body?.endIndex ?? req.query?.endIndex;
    const start = parseInt(startIndex, 10);
    const end = parseInt(endIndex, 10);

    if (isNaN(start) || isNaN(end)) {
      return res.status(400).json({ message: "Start index and end index must be valid integers." });
    }
    if (start < 1) {
      return res.status(400).json({ message: "Start index must be at least 1." });
    }
    if (start > end) {
      return res.status(400).json({ message: "Start index must be less than or equal to end index." });
    }

    // 1. Fetch target images to find their R2 paths
    const targetImages = await prisma.image.findMany({
      where: { id: { gte: start, lte: end } },
      select: { id: true, path: true }
    });

    // 2. Cascade delete from Cloudflare R2 in chunks of up to 1000 keys
    if (targetImages.length > 0) {
      const r2Keys = targetImages.map((img) => ({ Key: img.path })).filter((k) => !!k.Key);
      const CHUNK_SIZE = 1000;
      for (let i = 0; i < r2Keys.length; i += CHUNK_SIZE) {
        const chunk = r2Keys.slice(i, i + CHUNK_SIZE);
        try {
          await r2.send(
            new DeleteObjectsCommand({
              Bucket: bucketName,
              Delete: { Objects: chunk, Quiet: true },
            })
          );
        } catch (r2Err) {
          console.warn(`[R2 Cascade Delete] Warning deleting chunk ${i}: `, r2Err.message);
        }
      }
    }

    // 3. Cascade delete database images (Postgres foreign keys cascade-delete annotations and history)
    const deleteResult = await prisma.image.deleteMany({
      where: { id: { gte: start, lte: end } }
    });

    // 4. Cascade cleanup assignments that now have zero images remaining
    const allAssignments = await prisma.assignment.findMany();
    const deletedAssignmentIds = [];
    for (const asg of allAssignments) {
      const remainingInAsg = await prisma.image.count({
        where: { id: { gte: asg.startIndex, lte: asg.endIndex } }
      });
      if (remainingInAsg === 0) {
        await prisma.assignment.delete({ where: { id: asg.id } });
        deletedAssignmentIds.push(asg.id);
      }
    }

    // 5. Cascade cleanup review assignments that now have zero images remaining
    const allReviewAssignments = await prisma.reviewAssignment.findMany();
    for (const rAsg of allReviewAssignments) {
      const remainingInReview = await prisma.image.count({
        where: { id: { gte: rAsg.startIndex, lte: rAsg.endIndex } }
      });
      if (remainingInReview === 0) {
        await prisma.reviewAssignment.delete({ where: { id: rAsg.id } });
      }
    }

    // 6. Reset autoincrement sequence if all images were wiped out
    const remainingTotal = await prisma.image.count();
    let sequenceReset = false;
    if (remainingTotal === 0) {
      try {
        await prisma.$executeRawUnsafe("ALTER SEQUENCE images_id_seq RESTART WITH 1;");
        sequenceReset = true;
      } catch (seqErr) {
        console.warn("Could not restart sequence:", seqErr.message);
      }
    }

    // 7. Socket.io broadcast for instant UI update
    try {
      const io = req.app.get("io");
      if (io) {
        io.to("role:ADMIN")
          .to("role:REVIEWER")
          .to("role:ANNOTATOR")
          .emit("images_deleted", {
            startIndex: start,
            endIndex: end,
            deletedCount: deleteResult.count,
            deletedAssignmentIds,
            sequenceReset
          });
        const overview = await getOverviewData();
        io.to("role:ADMIN").emit("admin_overview_updated", overview);
      }
    } catch (sockErr) {
      console.warn("Socket emit error on image deletion:", sockErr.message);
    }

    if (deleteResult.count === 0 && deletedAssignmentIds.length === 0) {
      return res.status(200).json({
        message: `No images found in range #${start}–#${end} (already deleted or does not exist).`,
        deletedImages: 0,
        deletedAssignments: 0,
        remainingImages: remainingTotal,
        sequenceReset
      });
    }

    return res.status(200).json({
      message: `Successfully deleted ${deleteResult.count} images from range #${start}–#${end} with full cascade.`,
      deletedImages: deleteResult.count,
      deletedAssignments: deletedAssignmentIds.length,
      remainingImages: remainingTotal,
      sequenceReset
    });
  } catch (error) {
    console.error("Delete image range error:", error);
    return res.status(500).json({ message: "Failed to delete image range." });
  }
}
