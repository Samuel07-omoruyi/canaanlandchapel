
import { Router, Request, Response, NextFunction } from "express";
import { Pool } from "pg";
import { authenticateAdmin } from "../auth/authMiddleware.js";

const router = Router();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// ==========================================
// DATABASE TABLE SETUP
// ==========================================

let tablesReady: Promise<void> | null = null;

function ensureTables(
  _req: Request,
  res: Response,
  next: NextFunction
) {
  if (!tablesReady) {
    tablesReady = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS "TalkSession" (
          id SERIAL PRIMARY KEY,
          title TEXT NOT NULL,
          topic TEXT NOT NULL,
          description TEXT,
          "scheduledAt" TIMESTAMPTZ NOT NULL,
          instructions TEXT,
          "isPublished" BOOLEAN NOT NULL DEFAULT false,
          "createdById" INTEGER REFERENCES "Admin"(id) ON DELETE SET NULL,
          "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);

      await pool.query(`
        CREATE TABLE IF NOT EXISTS "DiscussionQuestion" (
          id SERIAL PRIMARY KEY,
          "sessionId" INTEGER NOT NULL
            REFERENCES "TalkSession"(id) ON DELETE CASCADE,
          question TEXT NOT NULL,
          "isAddressed" BOOLEAN NOT NULL DEFAULT false,
          "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "TalkSession_published_date_idx"
        ON "TalkSession" ("isPublished", "scheduledAt");
      `);

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "DiscussionQuestion_session_idx"
        ON "DiscussionQuestion" ("sessionId");
      `);
    })().catch((error) => {
      tablesReady = null;
      throw error;
    });
  }

  tablesReady
    .then(() => next())
    .catch((error) => {
      console.error("Talk Sessions database setup error:", error);

      res.status(500).json({
        status: "Error",
        message: "Talk Sessions database setup failed.",
      });
    });
}

router.use(ensureTables);

// ==========================================
// GET /api/talk-sessions
// Public: Get published sessions
// ==========================================

router.get("/", async (_req: Request, res: Response) => {
  try {
    const result = await pool.query(`
      SELECT
        id,
        title,
        topic,
        description,
        "scheduledAt",
        instructions
      FROM "TalkSession"
      WHERE "isPublished" = true
      ORDER BY "scheduledAt" ASC
    `);

    return res.json({
      status: "Success",
      count: result.rows.length,
      data: result.rows,
    });
  } catch (error) {
    console.error("Get talk sessions error:", error);

    return res.status(500).json({
      status: "Error",
      message: "Unable to retrieve talk sessions.",
    });
  }
});

// ==========================================
// GET /api/talk-sessions/admin/all
// Admin: Get all sessions
// ==========================================

router.get(
  "/admin/all",
  authenticateAdmin,
  async (_req: Request, res: Response) => {
    try {
      const result = await pool.query(`
        SELECT *
        FROM "TalkSession"
        ORDER BY "scheduledAt" DESC
      `);

      return res.json({
        status: "Success",
        count: result.rows.length,
        data: result.rows,
      });
    } catch (error) {
      console.error("Get all talk sessions error:", error);

      return res.status(500).json({
        status: "Error",
        message: "Unable to retrieve talk sessions.",
      });
    }
  }
);

// ==========================================
// POST /api/talk-sessions
// Admin: Create a session
// ==========================================

router.post(
  "/",
  authenticateAdmin,
  async (req: Request, res: Response) => {
    try {
      const {
        title,
        topic,
        description,
        scheduledAt,
        instructions,
      } = req.body;

      if (
        typeof title !== "string" || !title.trim() ||
        typeof topic !== "string" || !topic.trim()
      ) {
        return res.status(400).json({
          status: "Error",
          message: "Session title and topic are required.",
        });
      }

      if (
        typeof scheduledAt !== "string" ||
        Number.isNaN(Date.parse(scheduledAt))
      ) {
        return res.status(400).json({
          status: "Error",
          message: "A valid session date and time are required.",
        });
      }

      const result = await pool.query(
        `
        INSERT INTO "TalkSession" (
          title,
          topic,
          description,
          "scheduledAt",
          instructions,
          "isPublished",
          "createdById",
          "createdAt",
          "updatedAt"
        )
        VALUES ($1, $2, $3, $4, $5, false, $6, NOW(), NOW())
        RETURNING *
        `,
        [
          title.trim(),
          topic.trim(),
          description || null,
          scheduledAt,
          instructions || null,
          Number(res.locals.adminId),
        ]
      );

      return res.status(201).json({
        status: "Success",
        message: "Talk session created successfully.",
        data: result.rows[0],
      });
    } catch (error) {
      console.error("Create talk session error:", error);

      return res.status(500).json({
        status: "Error",
        message: "Unable to create talk session.",
      });
    }
  }
);

// ==========================================
// POST /api/talk-sessions/:id/questions
// Public: Submit an anonymous question
// ==========================================

router.post(
  "/:id/questions",
  async (req: Request, res: Response) => {
    try {
      const sessionId = Number(req.params.id);
      const { question } = req.body;

      if (!Number.isInteger(sessionId) || sessionId <= 0) {
        return res.status(400).json({
          status: "Error",
          message: "Invalid talk session.",
        });
      }

      if (
        typeof question !== "string" ||
        !question.trim() ||
        question.trim().length > 2000
      ) {
        return res.status(400).json({
          status: "Error",
          message: "Please enter a question between 1 and 2,000 characters.",
        });
      }

      const session = await pool.query(
        `
        SELECT id
        FROM "TalkSession"
        WHERE id = $1 AND "isPublished" = true
        `,
        [sessionId]
      );

      if (!session.rows.length) {
        return res.status(404).json({
          status: "Error",
          message: "This talk session is unavailable.",
        });
      }

      const result = await pool.query(
        `
        INSERT INTO "DiscussionQuestion" (
          "sessionId",
          question
        )
        VALUES ($1, $2)
        RETURNING id, "sessionId", "createdAt"
        `,
        [sessionId, question.trim()]
      );

      return res.status(201).json({
        status: "Success",
        message: "Your anonymous question has been submitted.",
        data: result.rows[0],
      });
    } catch (error) {
      console.error("Submit anonymous question error:", error);

      return res.status(500).json({
        status: "Error",
        message: "Unable to submit your question.",
      });
    }
  }
);

// ==========================================
// GET /api/talk-sessions/admin/:sessionId/questions
// Admin: View questions for a session
// ==========================================

router.get(
  "/admin/:sessionId/questions",
  authenticateAdmin,
  async (req: Request, res: Response) => {
    try {
      const sessionId = Number(req.params.sessionId);

      if (!Number.isInteger(sessionId) || sessionId <= 0) {
        return res.status(400).json({
          status: "Error",
          message: "Invalid session ID.",
        });
      }

      const result = await pool.query(
        `
        SELECT
          id,
          "sessionId",
          question,
          "isAddressed",
          "createdAt"
        FROM "DiscussionQuestion"
        WHERE "sessionId" = $1
        ORDER BY "createdAt" ASC
        `,
        [sessionId]
      );

      return res.json({
        status: "Success",
        count: result.rows.length,
        data: result.rows,
      });
    } catch (error) {
      console.error("Get discussion questions error:", error);

      return res.status(500).json({
        status: "Error",
        message: "Unable to retrieve discussion questions.",
      });
    }
  }
);

// ==========================================
// PATCH /api/talk-sessions/admin/questions/:questionId/addressed
// Admin: Mark a question addressed or unanswered
// ==========================================

router.patch(
  "/admin/questions/:questionId/addressed",
  authenticateAdmin,
  async (req: Request, res: Response) => {
    try {
      const questionId = Number(req.params.questionId);
      const { isAddressed } = req.body;

      if (!Number.isInteger(questionId) || questionId <= 0) {
        return res.status(400).json({
          status: "Error",
          message: "Invalid question ID.",
        });
      }

      if (typeof isAddressed !== "boolean") {
        return res.status(400).json({
          status: "Error",
          message: "isAddressed must be true or false.",
        });
      }

      const result = await pool.query(
        `
        UPDATE "DiscussionQuestion"
        SET "isAddressed" = $1
        WHERE id = $2
        RETURNING *
        `,
        [isAddressed, questionId]
      );

      if (!result.rows.length) {
        return res.status(404).json({
          status: "Error",
          message: "Question not found.",
        });
      }

      return res.json({
        status: "Success",
        message: isAddressed
          ? "Question marked as addressed."
          : "Question marked as unanswered.",
        data: result.rows[0],
      });
    } catch (error) {
      console.error("Update discussion question error:", error);

      return res.status(500).json({
        status: "Error",
        message: "Unable to update question status.",
      });
    }
  }
);

// ==========================================
// PUT /api/talk-sessions/:id
// Admin: Update a session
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
          message: "Invalid session ID.",
        });
      }

      const {
        title,
        topic,
        description,
        scheduledAt,
        instructions,
      } = req.body;

      if (
        typeof title !== "string" || !title.trim() ||
        typeof topic !== "string" || !topic.trim()
      ) {
        return res.status(400).json({
          status: "Error",
          message: "Session title and topic are required.",
        });
      }

      if (
        typeof scheduledAt !== "string" ||
        Number.isNaN(Date.parse(scheduledAt))
      ) {
        return res.status(400).json({
          status: "Error",
          message: "A valid session date and time are required.",
        });
      }

      const result = await pool.query(
        `
        UPDATE "TalkSession"
        SET
          title = $1,
          topic = $2,
          description = $3,
          "scheduledAt" = $4,
          instructions = $5,
          "updatedAt" = NOW()
        WHERE id = $6
        RETURNING *
        `,
        [
          title.trim(),
          topic.trim(),
          description || null,
          scheduledAt,
          instructions || null,
          id,
        ]
      );

      if (!result.rows.length) {
        return res.status(404).json({
          status: "Error",
          message: "Talk session not found.",
        });
      }

      return res.json({
        status: "Success",
        message: "Talk session updated successfully.",
        data: result.rows[0],
      });
    } catch (error) {
      console.error("Update talk session error:", error);

      return res.status(500).json({
        status: "Error",
        message: "Unable to update talk session.",
      });
    }
  }
);

// ==========================================
// PATCH /api/talk-sessions/:id/publish
// Admin: Publish or unpublish a session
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
          message: "Invalid session ID.",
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
        UPDATE "TalkSession"
        SET
          "isPublished" = $1,
          "updatedAt" = NOW()
        WHERE id = $2
        RETURNING *
        `,
        [isPublished, id]
      );

      if (!result.rows.length) {
        return res.status(404).json({
          status: "Error",
          message: "Talk session not found.",
        });
      }

      return res.json({
        status: "Success",
        message: isPublished
          ? "Talk session published successfully."
          : "Talk session unpublished successfully.",
        data: result.rows[0],
      });
    } catch (error) {
      console.error("Publish talk session error:", error);

      return res.status(500).json({
        status: "Error",
        message: "Unable to change publishing status.",
      });
    }
  }
);

// ==========================================
// DELETE /api/talk-sessions/:id
// Admin: Delete a session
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
          message: "Invalid session ID.",
        });
      }

      const result = await pool.query(
        `
        DELETE FROM "TalkSession"
        WHERE id = $1
        RETURNING id, title
        `,
        [id]
      );

      if (!result.rows.length) {
        return res.status(404).json({
          status: "Error",
          message: "Talk session not found.",
        });
      }

      return res.json({
        status: "Success",
        message: "Talk session deleted successfully.",
        data: result.rows[0],
      });
    } catch (error) {
      console.error("Delete talk session error:", error);

      return res.status(500).json({
        status: "Error",
        message: "Unable to delete talk session.",
      });
    }
  }
);

export default router;
