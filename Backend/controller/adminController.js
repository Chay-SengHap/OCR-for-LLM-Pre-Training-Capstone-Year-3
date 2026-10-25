import path from "node:path";
import bcrypt from "bcryptjs";
import prisma from "../config/prisma.js";

const TOTAL_DATASET_IMAGES = 6000;

/**
 * GET /api/admin/overview
 * Returns top-level statistics and dataset progress
 */
/**
 * Data fetcher for overview metrics (used by API route and real-time broadcasts)
 */
export async function getOverviewData() {
  const [totalImagesInDb, totalCompleted, totalAnnotations, activeAnnotatorsCount, assignments] = await Promise.all([
    prisma.image.count(),
    prisma.annotation.count({ where: { status: "COMPLETED" } }),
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
  const completedImages = totalCompleted;
  const pendingImages = Math.max(0, totalImages - completedImages);
  const overallProgress = totalImages > 0 ? Number(((completedImages / totalImages) * 100).toFixed(1)) : 0;

  return {
    totalImages,
    totalImagesInDb,
    completedImages,
    pendingImages,
    activeAnnotators: activeAnnotatorsCount,
    overallProgress,
    totalAssignments: assignments.length,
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
          status: "COMPLETED",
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
 * POST /api/admin/annotators
 * Create a new annotator account
 */
export async function createAnnotator(req, res) {
  try {
    const { firstName, lastName, email, username, password, isActive = true } = req.body;

    if (!email || !username || !password || !firstName) {
      return res.status(400).json({ message: "First name, username, email, and password are required." });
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
      if (password.length < 8) {
        return res.status(400).json({ message: "Password must be at least 8 characters long." });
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

    return res.status(200).json({ message: "Annotator updated successfully.", user: updated });
  } catch (error) {
    console.error("Update annotator error:", error);
    return res.status(500).json({ message: "Failed to update annotator." });
  }
}

/**
 * GET /api/admin/assignments
 * List all range assignments
 */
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

    const totalImagesInDb = await prisma.image.count();
    const maxDatasetImages = totalImagesInDb > 0 ? totalImagesInDb : TOTAL_DATASET_IMAGES;

    // Validation
    if (isNaN(start) || isNaN(end)) {
      return res.status(400).json({ message: "Start index and end index must be valid integers." });
    }
    if (start < 1) {
      return res.status(400).json({ message: "Start index must be at least 1." });
    }
    if (end > maxDatasetImages) {
      return res.status(400).json({ message: `End index cannot exceed ${maxDatasetImages}.` });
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

    const totalImagesInDb = await prisma.image.count();
    const maxDatasetImages = totalImagesInDb > 0 ? totalImagesInDb : TOTAL_DATASET_IMAGES;

    if (isNaN(start) || isNaN(end)) {
      return res.status(400).json({ message: "Start index and end index must be valid integers." });
    }
    if (start < 1) {
      return res.status(400).json({ message: "Start index must be at least 1." });
    }
    if (end > maxDatasetImages) {
      return res.status(400).json({ message: `End index cannot exceed ${maxDatasetImages}.` });
    }
    if (start > end) {
      return res.status(400).json({ message: "Start index must be less than or equal to end index." });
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
    await prisma.assignment.delete({ where: { id } });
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
    const { annotatorId, status = "COMPLETED", deduplicate = "false" } = req.query;

    const where = {};
    if (status && status !== "ALL") where.status = status;
    if (annotatorId && annotatorId !== "ALL") where.userId = annotatorId;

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
    res.setHeader("Content-Type", "application/x-jsonlines; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="khmer_ocr_groundtruth_${dateStr}.jsonl"`
    );

    return res.status(200).send(jsonlContent);
  } catch (error) {
    console.error("Export JSONL error:", error);
    return res.status(500).json({ message: "Failed to export JSONL data." });
  }
}
