
import { Router } from "express";
import { Pool } from "pg";
import { db } from "../prisma/db.js";
import { authenticateAdmin } from "../auth/authMiddleware.js";

const router = Router();

const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

// GET all published events (public)
router.get("/", async (req, res) => {
    try {
        const events = await db.orm.public.Event
            .where({ isPublished: true })
            .all();

        res.json({
            status: "Success",
            data: events
        });

    } catch (error) {
        console.error("Fetch events error:", error);

        res.status(500).json({
            status: "Error",
            message: "Unable to fetch events."
        });
    }
});


// GET all events (admin only, including unpublished)
router.get("/admin/all", authenticateAdmin, async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT * FROM "Event"
             ORDER BY "startsAt" DESC`
        );

        res.json({
            status: "Success",
            count: result.rows.length,
            data: result.rows
        });

    } catch (error) {
        console.error("Admin fetch events error:", error);

        res.status(500).json({
            status: "Error",
            message: "Unable to fetch all events."
        });
    }
});


// POST create a new event (admin only)
router.post("/", authenticateAdmin, async (req, res) => {
    try {
        const {
            title,
            description,
            location,
            startsAt,
            endsAt,
            imageUrl
        } = req.body;

        // Validate required fields
        if (
            typeof title !== "string" ||
            !title.trim() ||
            typeof startsAt !== "string"
        ) {
            res.status(400).json({
                status: "Error",
                message: "Event title and start date are required."
            });
            return;
        }

        const startDate = new Date(startsAt);
        const endDate = endsAt ? new Date(endsAt) : null;

        if (isNaN(startDate.getTime())) {
            res.status(400).json({
                status: "Error",
                message: "Invalid event start date."
            });
            return;
        }

        if (endsAt && (!endDate || isNaN(endDate.getTime()))) {
            res.status(400).json({
                status: "Error",
                message: "Invalid event end date."
            });
            return;
        }

        if (endDate && endDate <= startDate) {
            res.status(400).json({
                status: "Error",
                message: "Event end date must be after its start date."
            });
            return;
        }

        const adminId = Number(res.locals.adminId);

        if (!Number.isInteger(adminId) || adminId <= 0) {
            res.status(401).json({
                status: "Error",
                message: "Invalid administrator account."
            });
            return;
        }

        // Save event in PostgreSQL
        const result = await pool.query(
            `INSERT INTO "Event"
                (
                    title,
                    description,
                    location,
                    "startsAt",
                    "endsAt",
                    "imageUrl",
                    "isPublished",
                    "createdById",
                    "updatedAt"
                )
             VALUES ($1, $2, $3, $4, $5, $6, false, $7, NOW())
             RETURNING *`,
            [
                title.trim(),
                description || null,
                location || null,
                startDate,
                endDate,
                imageUrl || null,
                adminId
            ]
        );

        res.status(201).json({
            status: "Success",
            message: "Event created successfully.",
            data: result.rows[0]
        });

    } catch (error) {
        console.error("Create event error:", error);

        res.status(500).json({
            status: "Error",
            message: "Unable to create event."
        });
    }
});


// PUT update an existing event (admin only)
router.put("/:id", authenticateAdmin, async (req, res) => {
    try {
        const eventId = Number(req.params.id);

        if (!Number.isInteger(eventId) || eventId <= 0) {
            res.status(400).json({
                status: "Error",
                message: "Invalid event ID."
            });
            return;
        }

        const {
            title,
            description,
            location,
            startsAt,
            endsAt,
            imageUrl
        } = req.body;

        if (
            typeof title !== "string" ||
            !title.trim() ||
            typeof startsAt !== "string"
        ) {
            res.status(400).json({
                status: "Error",
                message: "Event title and start date are required."
            });
            return;
        }

        const startDate = new Date(startsAt);
        const endDate = endsAt ? new Date(endsAt) : null;

        if (
            isNaN(startDate.getTime()) ||
            (endsAt && (!endDate || isNaN(endDate.getTime())))
        ) {
            res.status(400).json({
                status: "Error",
                message: "Invalid event date."
            });
            return;
        }

        if (endDate && endDate <= startDate) {
            res.status(400).json({
                status: "Error",
                message: "End date must be after start date."
            });
            return;
        }

        const result = await pool.query(
            `UPDATE "Event"
             SET title = $1,
                 description = $2,
                 location = $3,
                 "startsAt" = $4,
                 "endsAt" = $5,
                 "imageUrl" = $6,
                 "updatedAt" = NOW()
             WHERE id = $7
             RETURNING *`,
            [
                title.trim(),
                description || null,
                location || null,
                startDate,
                endDate,
                imageUrl || null,
                eventId
            ]
        );

        if (result.rows.length === 0) {
            res.status(404).json({
                status: "Error",
                message: "Event not found."
            });
            return;
        }

        res.json({
            status: "Success",
            message: "Event updated successfully.",
            data: result.rows[0]
        });

    } catch (error) {
        console.error("Update event error:", error);

        res.status(500).json({
            status: "Error",
            message: "Unable to update event."
        });
    }
});

// PATCH publish or unpublish an event (admin only)
router.patch("/:id/publish", authenticateAdmin, async (req, res) => {
    try {
        const eventId = Number(req.params.id);
        const { isPublished } = req.body;

        if (!Number.isInteger(eventId) || eventId <= 0) {
            res.status(400).json({
                status: "Error",
                message: "Invalid event ID."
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
    `UPDATE "Event"
     SET "isPublished" = $1,
         "updatedAt" = NOW()
     WHERE id = $2
     RETURNING *`,
    [isPublished, eventId]
           );

        if (result.rows.length === 0) {
            res.status(404).json({
                status: "Error",
                message: "Event not found."
            });
            return;
        }

        res.json({
            status: "Success",
            message: isPublished
                ? "Event published successfully."
                : "Event unpublished successfully.",
            data: result.rows[0]
        });

    } catch (error) {
        console.error("Publish event error:", error);

        res.status(500).json({
            status: "Error",
            message: "Unable to update event publishing status."
        });
    }
});

// DELETE an event (admin only)
router.delete("/:id", authenticateAdmin, async (req, res) => {
    try {
        const eventId = Number(req.params.id);

        if (!Number.isInteger(eventId) || eventId <= 0) {
            res.status(400).json({
                status: "Error",
                message: "Invalid event ID."
            });
            return;
        }

        const result = await pool.query(
            `DELETE FROM "Event"
             WHERE id = $1
             RETURNING id, title`,
            [eventId]
        );

        if (result.rows.length === 0) {
            res.status(404).json({
                status: "Error",
                message: "Event not found."
            });
            return;
        }

        res.json({
            status: "Success",
            message: "Event deleted successfully.",
            data: result.rows[0]
        });

    } catch (error) {
        console.error("Delete event error:", error);

        res.status(500).json({
            status: "Error",
            message: "Unable to delete event."
        });
    }
});

export default router;
