
import { Router, Request, Response } from "express";
import { Pool } from "pg";
import { authenticateAdmin } from "../auth/authMiddleware.js";

const router = Router();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// ==========================================
// GET /api/sermons
// Public: Get all published sermons
// ==========================================

router.get("/", async (_req: Request, res: Response) => {
  try {
    const result = await pool.query(`
      SELECT
        id,
        title,
        preacher,
        description,
        scripture,
        "videoUrl",
        "audioUrl",
        "preachedAt"
      FROM "Sermon"
      WHERE "isPublished" = true
      ORDER BY "preachedAt" DESC NULLS LAST
    `);

    return res.json({
      status: "Success",
      count: result.rows.length,
      data: result.rows,
    });

  } catch (error) {
    console.error("Get sermons error:", error);

    return res.status(500).json({
      status: "Error",
      message: "Unable to retrieve sermons.",
    });
  }
});

// ==========================================
// GET /api/sermons/admin/all
// Admin: Get all sermons
// ==========================================

router.get(
  "/admin/all",
  authenticateAdmin,
  async (_req: Request, res: Response) => {
    try {
      const result = await pool.query(`
        SELECT *
        FROM "Sermon"
        ORDER BY "createdAt" DESC
      `);

      return res.json({
        status: "Success",
        count: result.rows.length,
        data: result.rows,
      });

    } catch (error) {
      console.error("Get all sermons error:", error);

      return res.status(500).json({
        status: "Error",
        message: "Unable to retrieve sermons.",
      });
    }
  }
);

// ==========================================
// POST /api/sermons
// Admin: Create a sermon
// ==========================================

router.post(
  "/",
  authenticateAdmin,
  async (req: Request, res: Response) => {
    try {
      const {
        title,
        preacher,
        description,
        scripture,
        videoUrl,
        audioUrl,
        preachedAt,
      } = req.body;

      if (
        typeof title !== "string" ||
        !title.trim() ||
        typeof preacher !== "string" ||
        !preacher.trim()
      ) {
        return res.status(400).json({
          status: "Error",
          message: "Sermon title and preacher are required.",
        });
      }

      if (
        preachedAt !== undefined &&
        preachedAt !== null &&
        preachedAt !== "" &&
        Number.isNaN(Date.parse(preachedAt))
      ) {
        return res.status(400).json({
          status: "Error",
          message: "Invalid sermon date.",
        });
      }

      const result = await pool.query(
        `
        INSERT INTO "Sermon" (
          title,
          preacher,
          description,
          scripture,
          "videoUrl",
          "audioUrl",
          "preachedAt",
          "isPublished",
          "createdById",
          "createdAt",
          "updatedAt"
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, false, $8, NOW(), NOW())
        RETURNING *
        `,
        [
          title.trim(),
          preacher.trim(),
          description || null,
          scripture || null,
          videoUrl || null,
          audioUrl || null,
          preachedAt || null,
          Number(res.locals.adminId),
        ]
      );

      return res.status(201).json({
        status: "Success",
        message: "Sermon created successfully.",
        data: result.rows[0],
      });

    } catch (error) {
      console.error("Create sermon error:", error);

      return res.status(500).json({
        status: "Error",
        message: "Unable to create sermon.",
      });
    }
  }
);

// ==========================================
// PUT /api/sermons/:id
// Admin: Update a sermon
// ==========================================

router.put(
  "/:id",
  authenticateAdmin,
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);

      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
          status: "Error",
          message: "Invalid sermon ID.",
        });
      }

      const {
        title,
        preacher,
        description,
        scripture,
        videoUrl,
        audioUrl,
        preachedAt,
      } = req.body;

      if (
        typeof title !== "string" ||
        !title.trim() ||
        typeof preacher !== "string" ||
        !preacher.trim()
      ) {
        return res.status(400).json({
          status: "Error",
          message: "Sermon title and preacher are required.",
        });
      }

      if (
        preachedAt !== undefined &&
        preachedAt !== null &&
        preachedAt !== "" &&
        Number.isNaN(Date.parse(preachedAt))
      ) {
        return res.status(400).json({
          status: "Error",
          message: "Invalid sermon date.",
        });
      }

      const result = await pool.query(
        `
        UPDATE "Sermon"
        SET
          title = $1,
          preacher = $2,
          description = $3,
          scripture = $4,
          "videoUrl" = $5,
          "audioUrl" = $6,
          "preachedAt" = $7,
          "updatedAt" = NOW()
        WHERE id = $8
        RETURNING *
        `,
        [
          title.trim(),
          preacher.trim(),
          description || null,
          scripture || null,
          videoUrl || null,
          audioUrl || null,
          preachedAt || null,
          id,
        ]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          status: "Error",
          message: "Sermon not found.",
        });
      }

      return res.json({
        status: "Success",
        message: "Sermon updated successfully.",
        data: result.rows[0],
      });

    } catch (error) {
      console.error("Update sermon error:", error);

      return res.status(500).json({
        status: "Error",
        message: "Unable to update sermon.",
      });
    }
  }
);

// ==========================================
// PATCH /api/sermons/:id/publish
// Admin: Publish or unpublish a sermon
// ==========================================

router.patch(
  "/:id/publish",
  authenticateAdmin,
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      const { isPublished } = req.body;

      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
          status: "Error",
          message: "Invalid sermon ID.",
        });
      }

      if (typeof isPublished !== "boolean") {
        return res.status(400).json({
          status: "Error",
          message: "isPublished must be true or false.",
        });
      }

      const result = await pool.query(
        `
        UPDATE "Sermon"
        SET
          "isPublished" = $1,
          "updatedAt" = NOW()
        WHERE id = $2
        RETURNING *
        `,
        [isPublished, id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          status: "Error",
          message: "Sermon not found.",
        });
      }

      return res.json({
        status: "Success",
        message: isPublished
          ? "Sermon published successfully."
          : "Sermon unpublished successfully.",
        data: result.rows[0],
      });

    } catch (error) {
      console.error("Publish sermon error:", error);

      return res.status(500).json({
        status: "Error",
        message: "Unable to change sermon publishing status.",
      });
    }
  }
);

// ==========================================
// DELETE /api/sermons/:id
// Admin: Delete a sermon
// ==========================================

router.delete(
  "/:id",
  authenticateAdmin,
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);

      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
          status: "Error",
          message: "Invalid sermon ID.",
        });
      }

      const result = await pool.query(
        `
        DELETE FROM "Sermon"
        WHERE id = $1
        RETURNING id, title
        `,
        [id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          status: "Error",
          message: "Sermon not found.",
        });
      }

      return res.json({
        status: "Success",
        message: "Sermon deleted successfully.",
        data: result.rows[0],
      });

    } catch (error) {
      console.error("Delete sermon error:", error);

      return res.status(500).json({
        status: "Error",
        message: "Unable to delete sermon.",
      });
    }
  }
);

export default router;
