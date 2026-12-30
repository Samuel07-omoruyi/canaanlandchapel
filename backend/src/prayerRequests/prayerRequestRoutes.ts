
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
        CREATE TABLE IF NOT EXISTS "PrayerRequest" (
          id SERIAL PRIMARY KEY,
          name VARCHAR(100),
          email VARCHAR(150),
          request TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'Pending'
            CHECK (status IN ('Pending', 'Prayed', 'Archived')),
          "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "PrayerRequest_status_createdAt_idx"
        ON "PrayerRequest" (status, "createdAt" DESC);
      `);
    })().catch((error) => {
      tablesReady = null;
      throw error;
    });
  }

  tablesReady
    .then(() => next())
    .catch((error) => {
      console.error("Prayer requests database setup error:", error);

      res.status(500).json({
        status: "Error",
        message: "Prayer requests database setup failed.",
      });
    });
}

router.use(ensureTables);

// ==========================================
// POST /api/prayer-requests
// Public: Submit a prayer request
// ==========================================

router.post("/", async (req: Request, res: Response) => {
  try {
    const { name, email, request } = req.body;

    if (
      typeof request !== "string" ||
      !request.trim() ||
      request.trim().length > 2000
    ) {
      return res.status(400).json({
        status: "Error",
        message: "Please enter a prayer request (maximum 2000 characters).",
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

    if (
      email !== undefined &&
      email !== null &&
      email !== "" &&
      (
        typeof email !== "string" ||
        email.trim().length > 150 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
      )
    ) {
      return res.status(400).json({
        status: "Error",
        message: "Please provide a valid email address.",
      });
    }

    const result = await pool.query(
      `INSERT INTO "PrayerRequest" (name, email, request)
       VALUES ($1, $2, $3)
       RETURNING id, status, "createdAt"`,
      [
        typeof name === "string" ? name.trim() || null : null,
        typeof email === "string" ? email.trim().toLowerCase() || null : null,
        request.trim(),
      ]
    );

    return res.status(201).json({
      status: "Success",
      message: "Your prayer request has been received. Our prayer team will keep it in prayer.",
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Submit prayer request error:", error);

    return res.status(500).json({
      status: "Error",
      message: "Unable to submit your prayer request. Please try again.",
    });
  }
});

// ==========================================
// GET /api/prayer-requests/admin/all
// Admin: Get all prayer requests
// ==========================================

router.get("/admin/all", authenticateAdmin, async (_req, res) => {
  try {
    const result = await pool.query(`
      SELECT *
      FROM "PrayerRequest"
      ORDER BY
        CASE status
          WHEN 'Pending' THEN 1
          WHEN 'Prayed' THEN 2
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
    console.error("Fetch prayer requests error:", error);

    return res.status(500).json({
      status: "Error",
      message: "Unable to fetch prayer requests.",
    });
  }
});

// ==========================================
// PATCH /api/prayer-requests/:id/status
// Admin: Update prayer request status
// ==========================================

router.patch("/:id/status", authenticateAdmin, async (req, res) => {
  const requestId = Number(req.params.id);
  const { status } = req.body;

  if (!Number.isInteger(requestId) || requestId <= 0) {
    return res.status(400).json({
      status: "Error",
      message: "Invalid prayer request ID.",
    });
  }

  if (!["Prayed", "Archived"].includes(status)) {
    return res.status(400).json({
      status: "Error",
      message: "Status must be Prayed or Archived.",
    });
  }

  try {
    const result = await pool.query(
      `UPDATE "PrayerRequest"
       SET status = $1, "updatedAt" = NOW()
       WHERE id = $2
       RETURNING *`,
      [status, requestId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        status: "Error",
        message: "Prayer request not found.",
      });
    }

    return res.json({
      status: "Success",
      message: `Prayer request marked as ${status.toLowerCase()}.`,
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Update prayer request status error:", error);

    return res.status(500).json({
      status: "Error",
      message: "Unable to update prayer request.",
    });
  }
});

export default router;
