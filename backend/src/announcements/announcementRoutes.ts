
import { Router } from "express";
import { Pool } from "pg";
import { authenticateAdmin } from "../auth/authMiddleware.js";

const router = Router();

const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

// GET all published announcements (public)
router.get("/", async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT * FROM "Announcement"
             WHERE "isPublished" = true
             ORDER BY "publishedAt" DESC NULLS LAST`
        );

        res.json({
            status: "Success",
            count: result.rows.length,
            data: result.rows
        });

    } catch (error) {
        console.error("Fetch announcements error:", error);

        res.status(500).json({
            status: "Error",
            message: "Unable to fetch announcements."
        });
    }
});

// GET all announcements (admin only)
router.get("/admin/all", authenticateAdmin, async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT * FROM "Announcement"
             ORDER BY "createdAt" DESC`
        );

        res.json({
            status: "Success",
            count: result.rows.length,
            data: result.rows
        });

    } catch (error) {
        console.error("Admin fetch announcements error:", error);

        res.status(500).json({
            status: "Error",
            message: "Unable to fetch all announcements."
        });
    }
});


// POST create a new announcement (admin only)
router.post("/", authenticateAdmin, async (req, res) => {
    try {
        const { title, content } = req.body;

        // Validate required fields
        if (
            typeof title !== "string" ||
            !title.trim() ||
            typeof content !== "string" ||
            !content.trim()
        ) {
            res.status(400).json({
                status: "Error",
                message: "Announcement title and content are required."
            });
            return;
        }

        const adminId = Number(res.locals.adminId);

        if (!Number.isInteger(adminId) || adminId <= 0) {
            res.status(401).json({
                status: "Error",
                message: "Invalid administrator authentication."
            });
            return;
        }

        const result = await pool.query(
            `INSERT INTO "Announcement"
                (title, content, "isPublished", "publishedAt",
                 "createdById", "updatedAt")
             VALUES ($1, $2, false, NULL, $3, NOW())
             RETURNING *`,
            [title.trim(), content.trim(), adminId]
        );

        res.status(201).json({
            status: "Success",
            message: "Announcement created successfully.",
            data: result.rows[0]
        });

    } catch (error) {
        console.error("Create announcement error:", error);

        res.status(500).json({
            status: "Error",
            message: "Unable to create announcement."
        });
    }
});


// PUT update an announcement (admin only)
router.put("/:id", authenticateAdmin, async (req, res) => {
    try {
        const announcementId = Number(req.params.id);
        const { title, content } = req.body;

        if (!Number.isInteger(announcementId) || announcementId <= 0) {
            res.status(400).json({
                status: "Error",
                message: "Invalid announcement ID."
            });
            return;
        }

        if (
            typeof title !== "string" ||
            !title.trim() ||
            typeof content !== "string" ||
            !content.trim()
        ) {
            res.status(400).json({
                status: "Error",
                message: "Announcement title and content are required."
            });
            return;
        }

        const result = await pool.query(
            `UPDATE "Announcement"
             SET title = $1,
                 content = $2,
                 "updatedAt" = NOW()
             WHERE id = $3
             RETURNING *`,
            [title.trim(), content.trim(), announcementId]
        );

        if (result.rows.length === 0) {
            res.status(404).json({
                status: "Error",
                message: "Announcement not found."
            });
            return;
        }

        res.json({
            status: "Success",
            message: "Announcement updated successfully.",
            data: result.rows[0]
        });

    } catch (error) {
        console.error("Update announcement error:", error);

        res.status(500).json({
            status: "Error",
            message: "Unable to update announcement."
        });
    }
});


// PATCH publish or unpublish an announcement (admin only)
router.patch("/:id/publish", authenticateAdmin, async (req, res) => {
    try {
        const announcementId = Number(req.params.id);
        const { isPublished } = req.body;

        if (!Number.isInteger(announcementId) || announcementId <= 0) {
            res.status(400).json({
                status: "Error",
                message: "Invalid announcement ID."
            });
            return;
        }

        if (typeof isPublished !== "boolean") {
            res.status(400).json({
                status: "Error",
                message: "isPublished must be true or false."
            });
            return;
        }

        const result = await pool.query(
            `UPDATE "Announcement"
             SET "isPublished" = $1,
                 "publishedAt" = CASE
                     WHEN $1 = true THEN NOW()
                     ELSE NULL
                 END,
                 "updatedAt" = NOW()
             WHERE id = $2
             RETURNING *`,
            [isPublished, announcementId]
        );

        if (result.rows.length === 0) {
            res.status(404).json({
                status: "Error",
                message: "Announcement not found."
            });
            return;
        }

        res.json({
            status: "Success",
            message: isPublished
                ? "Announcement published successfully."
                : "Announcement unpublished successfully.",
            data: result.rows[0]
        });

    } catch (error) {
        console.error("Publish announcement error:", error);

        res.status(500).json({
            status: "Error",
            message: "Unable to update announcement publishing status."
        });
    }
});


// DELETE an announcement (admin only)
router.delete("/:id", authenticateAdmin, async (req, res) => {
    try {
        const announcementId = Number(req.params.id);

        if (!Number.isInteger(announcementId) || announcementId <= 0) {
            res.status(400).json({
                status: "Error",
                message: "Invalid announcement ID."
            });
            return;
        }

        const result = await pool.query(
            `DELETE FROM "Announcement"
             WHERE id = $1
             RETURNING id, title`,
            [announcementId]
        );

        if (result.rows.length === 0) {
            res.status(404).json({
                status: "Error",
                message: "Announcement not found."
            });
            return;
        }

        res.json({
            status: "Success",
            message: "Announcement deleted successfully.",
            data: result.rows[0]
        });

    } catch (error) {
        console.error("Delete announcement error:", error);

        res.status(500).json({
            status: "Error",
            message: "Unable to delete announcement."
        });
    }
});

export default router;
