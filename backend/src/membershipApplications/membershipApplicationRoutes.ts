
import { Router, Request, Response, NextFunction } from "express";
import { Pool } from "pg";
import { authenticateAdmin } from "../auth/authMiddleware.js";
import { sendMembershipEmail } from "../email/emailService.js";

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
        CREATE TABLE IF NOT EXISTS "MembershipApplication" (
          id SERIAL PRIMARY KEY,
          "fullName" TEXT NOT NULL,
          email TEXT NOT NULL,
          phone TEXT NOT NULL,
          "departmentId" INTEGER NOT NULL
            REFERENCES "Department"(id) ON DELETE RESTRICT,
          status TEXT NOT NULL DEFAULT 'Pending'
            CHECK (status IN ('Pending', 'Approved', 'Rejected')),
          message TEXT,
          "reviewedAt" TIMESTAMPTZ,
          "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "MembershipApplication_status_idx"
        ON "MembershipApplication" (status, "createdAt" DESC);
      `);
    })().catch((error) => {
      tablesReady = null;
      throw error;
    });
  }

  tablesReady
    .then(() => next())
    .catch((error) => {
      console.error("Membership applications database setup error:", error);

      res.status(500).json({
        status: "Error",
        message: "Membership applications database setup failed.",
      });
    });
}

router.use(ensureTables);

// ==========================================
// POST /api/membership-applications
// Public: Submit an application
// ==========================================

router.post("/", async (req: Request, res: Response) => {
  try {
    const { fullName, email, phone, departmentId, message } = req.body;

    if (
      typeof fullName !== "string" ||
      !fullName.trim() ||
      typeof email !== "string" ||
      !email.trim() ||
      typeof phone !== "string" ||
      !phone.trim()
    ) {
      return res.status(400).json({
        status: "Error",
        message: "Full name, email and phone number are required.",
      });
    }

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      email.trim().length > 150
    ) {
      return res.status(400).json({
        status: "Error",
        message: "Please provide a valid email address.",
      });
    }

    if (fullName.trim().length > 100 || phone.trim().length > 30) {
      return res.status(400).json({
        status: "Error",
        message: "Some application fields exceed their allowed length.",
      });
    }

    const selectedDepartmentId = Number(departmentId);

    if (
      !Number.isInteger(selectedDepartmentId) ||
      selectedDepartmentId <= 0
    ) {
      return res.status(400).json({
        status: "Error",
        message: "Please select a valid department.",
      });
    }

    const department = await pool.query(
  `SELECT id, name FROM "Department"
   WHERE id = $1 AND "isActive" = true`,
  [selectedDepartmentId]
  );

    if (department.rows.length === 0) {
      return res.status(400).json({
        status: "Error",
        message: "The selected department is unavailable.",
      });
    }

    const result = await pool.query(
      `INSERT INTO "MembershipApplication"
        ("fullName", email, phone, "departmentId", message)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, "fullName", email, phone, "departmentId", status, "createdAt"`,
      [
        fullName.trim(),
        email.trim().toLowerCase(),
        phone.trim(),
        selectedDepartmentId,
        typeof message === "string" ? message.trim() || null : null,
      ]
    );

    try {
  await sendMembershipEmail({
    to: email.trim().toLowerCase(),
    fullName: fullName.trim(),
    departmentName: department.rows[0].name,
    type: "submitted",
  });
} catch (emailError) {
  console.error("Membership submission email error:", emailError);
}

    return res.status(201).json({
      status: "Success",
      message: "Your membership application has been submitted successfully.",
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Submit membership application error:", error);

    return res.status(500).json({
      status: "Error",
      message: "Unable to submit your application.",
    });
  }
});

// ==========================================
// GET /api/membership-applications/admin/all
// Admin: Get all applications
// ==========================================

router.get("/admin/all", authenticateAdmin, async (_req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        ma.*,
        d.name AS "departmentName"
      FROM "MembershipApplication" ma
      LEFT JOIN "Department" d
        ON d.id = ma."departmentId"
      ORDER BY
        CASE ma.status
          WHEN 'Pending' THEN 1
          WHEN 'Approved' THEN 2
          ELSE 3
        END,
        ma."createdAt" DESC
    `);

    return res.json({
      status: "Success",
      count: result.rows.length,
      data: result.rows,
    });
  } catch (error) {
    console.error("Fetch membership applications error:", error);

    return res.status(500).json({
      status: "Error",
      message: "Unable to fetch membership applications.",
    });
  }
});

// ==========================================
// PATCH /api/membership-applications/:id/status
// Admin: Approve or reject an application
// ==========================================


router.patch("/:id/status", authenticateAdmin, async (req, res) => {
  const applicationId = Number(req.params.id);
  const { status } = req.body;

  if (!Number.isInteger(applicationId) || applicationId <= 0) {
    return res.status(400).json({
      status: "Error",
      message: "Invalid application ID.",
    });
  }

  if (!["Approved", "Rejected"].includes(status)) {
    return res.status(400).json({
      status: "Error",
      message: "Status must be Approved or Rejected.",
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const applicationResult = await client.query(
      `SELECT *
       FROM "MembershipApplication"
       WHERE id = $1
       FOR UPDATE`,
      [applicationId]
    );

    if (applicationResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        status: "Error",
        message: "Membership application not found.",
      });
    }

    const application = applicationResult.rows[0];

    if (application.status !== "Pending") {
      await client.query("ROLLBACK");

      return res.status(409).json({
        status: "Error",
        message: `This application has already been ${application.status.toLowerCase()}.`,
      });
    }

    const departmentResult = await client.query(
      `SELECT id, name
       FROM "Department"
       WHERE id = $1`,
      [application.departmentId]
    );

    if (departmentResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        status: "Error",
        message: "The selected department no longer exists.",
      });
    }

    const departmentName = departmentResult.rows[0].name;

    if (status === "Approved") {
      // Reuse an existing member with the same email.
      const existingMember = await client.query(
        `SELECT id
         FROM "ChurchMember"
         WHERE LOWER(email) = LOWER($1)
         LIMIT 1`,
        [application.email]
      );

      let memberId: number;

      if (existingMember.rows.length > 0) {
        memberId = existingMember.rows[0].id;
      } else {
        const newMember = await client.query(
          `INSERT INTO "ChurchMember"
            ("fullName", email, phone, "dateJoined", "isActive", "createdAt", "updatedAt")
           VALUES ($1, $2, $3, NOW(), true, NOW(), NOW())
           RETURNING id`,
          [
            application.fullName,
            application.email,
            application.phone,
          ]
        );

        memberId = newMember.rows[0].id;
      }

      // Avoid duplicate department memberships.
      await client.query(
        `INSERT INTO "DepartmentMembership"
          ("memberId", "departmentId", "joinedAt")
         SELECT $1, $2, NOW()
         WHERE NOT EXISTS (
           SELECT 1
           FROM "DepartmentMembership"
           WHERE "memberId" = $1
             AND "departmentId" = $2
         )`,
        [memberId, application.departmentId]
      );
    }

    const updated = await client.query(
      `UPDATE "MembershipApplication"
       SET status = $1,
           "reviewedAt" = NOW()
       WHERE id = $2
       RETURNING *`,
      [status, applicationId]
    );

    await client.query("COMMIT");

    // Send the decision email after the database transaction commits.
    try {
      await sendMembershipEmail({
        to: application.email,
        fullName: application.fullName,
        departmentName,
        type: status === "Approved" ? "approved" : "rejected",
      });
    } catch (emailError) {
      console.error("Membership decision email error:", emailError);
    }

    return res.json({
      status: "Success",
      message: `Application ${status.toLowerCase()} successfully.`,
      data: updated.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");

    console.error("Review membership application error:", error);

    return res.status(500).json({
      status: "Error",
      message: "Unable to update membership application.",
    });
  } finally {
    client.release();
  }
});


export default router;
