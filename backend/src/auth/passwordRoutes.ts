
import { Router, type Request, type Response, type NextFunction } from "express";
import { Pool } from "pg";
import { randomBytes, createHash } from "crypto";
import { authenticateAdmin } from "./authMiddleware.js";
import { hashPassword, verifyPassword } from "./auth.js";
import { sendEmail } from "../email/emailService.js";

const router = Router();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

const FRONTEND_URL =
  process.env.FRONTEND_URL || "https://canaanlandchapel.netlify.app";

const RESET_EXPIRY_MINUTES = 15;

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
        CREATE TABLE IF NOT EXISTS "AdminPasswordReset" (
          id SERIAL PRIMARY KEY,
          "adminId" INTEGER NOT NULL
            REFERENCES "Admin"(id) ON DELETE CASCADE,
          "tokenHash" VARCHAR(64) NOT NULL UNIQUE,
          "expiresAt" TIMESTAMPTZ NOT NULL,
          "usedAt" TIMESTAMPTZ,
          "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "AdminPasswordReset_adminId_idx"
        ON "AdminPasswordReset" ("adminId");
      `);
    })().catch((error) => {
      tablesReady = null;
      throw error;
    });
  }

  tablesReady
    .then(() => next())
    .catch((error) => {
      console.error("Password routes database setup error:", error);

      res.status(500).json({
        status: "Error",
        message: "Password management database setup failed.",
      });
    });
}

router.use(ensureTables);

// ==========================================
// HELPERS
// ==========================================

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[character];
  });
}

function validPassword(password: string): boolean {
  return (
    typeof password === "string" &&
    password.length >= 8 &&
    password.length <= 128
  );
}

// ==========================================
// POST /api/auth/forgot-password
// Request a password-reset email
// ==========================================

router.post("/forgot-password", async (req: Request, res: Response) => {
  const genericMessage =
    "If an active administrator account exists for that email, a password-reset link will be sent.";

  try {
    const { email } = req.body;

    if (
      typeof email !== "string" ||
      !email.trim() ||
      email.trim().length > 150
    ) {
      return res.status(400).json({
        status: "Error",
        message: "Please enter a valid email address.",
      });
    }

    const result = await pool.query(
      `SELECT id, "fullName", email
       FROM "Admin"
       WHERE email = $1 AND "isActive" = TRUE
       LIMIT 1`,
      [email.trim().toLowerCase()]
    );

    // Do not reveal whether an administrator account exists.
    if (result.rows.length === 0) {
      return res.json({
        status: "Success",
        message: genericMessage,
      });
    }

    const admin = result.rows[0];

// Prevent repeated reset-email requests within 60 seconds.
const recentRequest = await pool.query(
  `SELECT id
   FROM "AdminPasswordReset"
   WHERE "adminId" = $1
     AND "createdAt" > NOW() - INTERVAL '60 seconds'
   LIMIT 1`,
  [admin.id]
);

if (recentRequest.rows.length > 0) {
  return res.json({
    status: "Success",
    message: genericMessage,
  });
}

// Generate a secure random token.

    // Generate a secure random token.
    const token = randomBytes(32).toString("hex");
    const tokenHash = hashToken(token);

    // Invalidate previous unused reset links.
    await pool.query(
      `UPDATE "AdminPasswordReset"
       SET "usedAt" = NOW()
       WHERE "adminId" = $1 AND "usedAt" IS NULL`,
      [admin.id]
    );

    // Store only the token hash.
    await pool.query(
      `INSERT INTO "AdminPasswordReset"
       ("adminId", "tokenHash", "expiresAt")
       VALUES ($1, $2, NOW() + INTERVAL '15 minutes')`,
      [admin.id, tokenHash]
    );

    const resetLink =
      `${FRONTEND_URL}/reset-password.html?token=${token}`;

    const emailSent = await sendEmail({
      to: admin.email,
      subject: "Reset Your Admin Password | Canaanland Chapel",
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#333;line-height:1.6;">
          <div style="background:#1c2541;padding:25px;text-align:center;color:white;">
            <h2>Canaanland Chapel</h2>
            <p>The Land of Promise</p>
          </div>
          <div style="padding:30px 20px;">
            <p>Hello ${escapeHtml(admin.fullName)},</p>
            <h2>Password Reset Request</h2>
            <p>We received a request to reset your administrator password.</p>
            <p>This link expires in 15 minutes and can only be used once.</p>
            <p>
              <a href="${resetLink}"
                 style="display:inline-block;background:#e3a72f;color:#1c2541;padding:12px 22px;text-decoration:none;font-weight:bold;border-radius:6px;">
                Reset Password
              </a>
            </p>
            <p>If you did not request this, you can safely ignore this email.</p>
            <p>Canaanland Chapel</p>
          </div>
        </div>
      `,
      text: `A password reset was requested for your Canaanland Chapel administrator account.

Reset your password using this link:
${resetLink}

This link expires in 15 minutes and can only be used once.

If you did not request this, ignore this email.`,
    });

    if (!emailSent) {
      await pool.query(
        `UPDATE "AdminPasswordReset"
         SET "usedAt" = NOW()
         WHERE "tokenHash" = $1`,
        [tokenHash]
      );
    }

    return res.json({
      status: "Success",
      message: genericMessage,
    });
  } catch (error) {
    console.error("Forgot password error:", error);

    return res.status(500).json({
      status: "Error",
      message: "Unable to process your request. Please try again.",
    });
  }
});

// ==========================================
// POST /api/auth/reset-password
// Reset password using email token
// ==========================================

router.post("/reset-password", async (req: Request, res: Response) => {
  try {
    const { token, newPassword } = req.body;

    if (
      typeof token !== "string" ||
      token.length !== 64 ||
      !validPassword(newPassword)
    ) {
      return res.status(400).json({
        status: "Error",
        message: "Please provide a valid reset token and a password of 8–128 characters.",
      });
    }

    const tokenHash = hashToken(token);

    const result = await pool.query(
      `SELECT id, "adminId"
       FROM "AdminPasswordReset"
       WHERE "tokenHash" = $1
         AND "usedAt" IS NULL
         AND "expiresAt" > NOW()
       LIMIT 1`,
      [tokenHash]
    );

    if (result.rows.length === 0) {
      return res.status(400).json({
        status: "Error",
        message: "This password-reset link is invalid or has expired. Please request another.",
      });
    }

    const resetRecord = result.rows[0];
    const passwordHash = await hashPassword(newPassword);

    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const updateResult = await client.query(
        `UPDATE "AdminPasswordReset"
         SET "usedAt" = NOW()
         WHERE id = $1
           AND "usedAt" IS NULL
           AND "expiresAt" > NOW()
         RETURNING id`,
        [resetRecord.id]
      );

      if (updateResult.rows.length === 0) {
        await client.query("ROLLBACK");

        return res.status(400).json({
          status: "Error",
          message: "This password-reset link is invalid or has expired. Please request another.",
        });
      }

      await client.query(
        `UPDATE "Admin"
         SET "passwordHash" = $1
         WHERE id = $2`,
        [passwordHash, resetRecord.adminId]
      );

      await client.query(
        `UPDATE "AdminPasswordReset"
         SET "usedAt" = NOW()
         WHERE "adminId" = $1 AND "usedAt" IS NULL`,
        [resetRecord.adminId]
      );

      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }

    return res.json({
      status: "Success",
      message: "Your password has been reset successfully. You can now sign in.",
    });
  } catch (error) {
    console.error("Reset password error:", error);

    return res.status(500).json({
      status: "Error",
      message: "Unable to reset your password. Please try again.",
    });
  }
});

// ==========================================
// POST /api/auth/change-password
// Change password while logged in
// ==========================================

router.post(
  "/change-password",
  authenticateAdmin,
  async (req: Request, res: Response) => {
    try {
      const { currentPassword, newPassword } = req.body;

      if (
        typeof currentPassword !== "string" ||
        !currentPassword ||
        !validPassword(newPassword)
      ) {
        return res.status(400).json({
          status: "Error",
          message: "Enter your current password and a new password of 8–128 characters.",
        });
      }

      const adminResult = await pool.query(
        `SELECT id, "passwordHash"
         FROM "Admin"
         WHERE id = $1 AND "isActive" = TRUE
         LIMIT 1`,
        [Number(res.locals.adminId)]
      );

      if (adminResult.rows.length === 0) {
        return res.status(401).json({
          status: "Error",
          message: "Administrator account not found or inactive.",
        });
      }

      const admin = adminResult.rows[0];

      const passwordIsValid = await verifyPassword(
        currentPassword,
        admin.passwordHash
      );

      if (!passwordIsValid) {
        return res.status(400).json({
          status: "Error",
          message: "Your current password is incorrect.",
        });
      }

      if (currentPassword === newPassword) {
        return res.status(400).json({
          status: "Error",
          message: "Your new password must be different from your current password.",
        });
      }

      const newPasswordHash = await hashPassword(newPassword);

      await pool.query(
        `UPDATE "Admin"
         SET "passwordHash" = $1
         WHERE id = $2`,
        [newPasswordHash, admin.id]
      );

      // Invalidate outstanding reset links.
      await pool.query(
        `UPDATE "AdminPasswordReset"
         SET "usedAt" = NOW()
         WHERE "adminId" = $1 AND "usedAt" IS NULL`,
        [admin.id]
      );

      return res.json({
        status: "Success",
        message: "Your password has been changed successfully.",
      });
    } catch (error) {
      console.error("Change password error:", error);

      return res.status(500).json({
        status: "Error",
        message: "Unable to change your password. Please try again.",
      });
    }
  }
);

export default router;
