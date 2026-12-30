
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
        CREATE TABLE IF NOT EXISTS "Suggestion" (
          id SERIAL PRIMARY KEY,
          name VARCHAR(100),
          category VARCHAR(100) NOT NULL DEFAULT 'General',
          message TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'Pending'
            CHECK (status IN ('Pending', 'Reviewed', 'Archived')),
          "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "Suggestion_status_createdAt_idx"
        ON "Suggestion" (status, "createdAt" DESC);
      `);
    })().catch((error) => {
      tablesReady = null;
      throw error;
    });
  }

  tablesReady
    .then(() => next())
    .catch((error) => {
      console.error("Suggestions database setup error:", error);

      res.status(500).json({
        status: "Error",
        message: "Suggestions database setup failed.",
      });
    });
}

router.use(ensureTables);

// ==========================================
// POST /api/suggestions
// Public: Submit a suggestion
// ==========================================

router.post("/", async (req: Request, res: Response) => {
  try {
    const { name, category, message } = req.body;

    if (
      typeof message !== "string" ||
      !message.trim() ||
      message.trim().length > 2000
    ) {
      return res.status(400).json({
        status: "Error",
        message: "Please enter a suggestion (maximum 2000 characters).",
      });
    }

    if (
      name !== undefined &&
      name !== null &&
      (typeof name !== "string" || name.trim().length > 100)
    ) {
      return res.status(400).json({
        status: "Error",
        message: "Name must not exceed 100 characters.",
      });
    }

    const allowedCategories = [
      "General",
      "Worship service",
      "Programs and events",
      "Facilities",
      "Website",
    ];

    const selectedCategory =
      category === undefined || category === null || category === ""
        ? "General"
        : category;

    if (
      typeof selectedCategory !== "string" ||
      !allowedCategories.includes(selectedCategory)
    ) {
      return res.status(400).json({
        status: "Error",
        message: "Please select a valid suggestion topic.",
      });
    }

    const result = await pool.query(
      `INSERT INTO "Suggestion" (name, category, message)
       VALUES ($1, $2, $3)
       RETURNING id, status, "createdAt"`,
      [
        typeof name === "string" ? name.trim() || null : null,
        selectedCategory,
        message.trim(),
      ]
    );

    return res.status(201).json({
      status: "Success",
      message: "Thank you! Your suggestion has been received.",
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Submit suggestion error:", error);

    return res.status(500).json({
      status: "Error",
      message: "Unable to submit your suggestion. Please try again.",
    });
  }
});

// ==========================================
// GET /api/suggestions/admin/all
// Admin: Get all suggestions
// ==========================================

router.get("/admin/all", authenticateAdmin, async (_req, res) => {
  try {
    const result = await pool.query(`
      SELECT *
      FROM "Suggestion"
      ORDER BY
        CASE status
          WHEN 'Pending' THEN 1
          WHEN 'Reviewed' THEN 2
          ELSE 3
        END,
        "createdAt" DESC
    `);

    return res.json({
      status: "Success",
      count: result.rows.length,
      data: result.rows,
    });
  } catch (error) {
    console.error("Fetch suggestions error:", error);

    return res.status(500).json({
      status: "Error",
      message: "Unable to fetch suggestions.",
    });
  }
});

// ==========================================
// PATCH /api/suggestions/:id/status
// Admin: Update suggestion status
// ==========================================

router.patch("/:id/status", authenticateAdmin, async (req, res) => {
  const suggestionId = Number(req.params.id);
  const { status } = req.body;

  if (!Number.isInteger(suggestionId) || suggestionId <= 0) {
    return res.status(400).json({
      status: "Error",
      message: "Invalid suggestion ID.",
    });
  }

  if (!["Reviewed", "Archived"].includes(status)) {
    return res.status(400).json({
      status: "Error",
      message: "Status must be Reviewed or Archived.",
    });
  }

  try {
    const result = await pool.query(
      `UPDATE "Suggestion"
       SET status = $1, "updatedAt" = NOW()
       WHERE id = $2
       RETURNING *`,
      [status, suggestionId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        status: "Error",
        message: "Suggestion not found.",
      });
    }

    return res.json({
      status: "Success",
      message: `Suggestion marked as ${status.toLowerCase()}.`,
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Update suggestion status error:", error);

    return res.status(500).json({
      status: "Error",
      message: "Unable to update suggestion.",
    });
  }
});

export default router;
