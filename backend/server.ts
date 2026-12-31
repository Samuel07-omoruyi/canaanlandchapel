
import express from "express";
import cors from "cors";
import "dotenv/config";

import { db } from "./src/prisma/db.js";
import authRoutes from "./src/auth/authRoutes.js";
import { authenticateAdmin } from "./src/auth/authMiddleware.js";
import eventRoutes from "./src/events/eventRoutes.js";
import announcementRoutes from "./src/announcements/announcementRoutes.js";
import sermonRoutes from "./src/sermons/sermonRoutes.js";
import departmentRoutes from "./src/departments/departmentRoutes.js";
import talkSessionRoutes from "./src/talkSessions/talkSessionRoutes.js";
import membershipApplicationRoutes from "./src/membershipApplications/membershipApplicationRoutes.js";
import prayerRequestRoutes from "./src/prayerRequests/prayerRequestRoutes.js";
import suggestionRoutes from "./src/suggestions/suggestionRoutes.js";
import passwordRoutes from "./src/auth/passwordRoutes.js";

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Authentication routes
app.use("/api/auth", authRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/announcements", announcementRoutes);
app.use("/api/sermons", sermonRoutes);
app.use("/api/departments", departmentRoutes);
app.use("/api/talk-sessions", talkSessionRoutes);
app.use("/api/membership-applications", membershipApplicationRoutes);
app.use("/api/prayer-requests", prayerRequestRoutes);
app.use("/api/suggestions", suggestionRoutes);
app.use("/api/auth", passwordRoutes);

// Test route
app.get("/", (req, res) => {
    res.json({
        message: "Canaanland Chapel Backend is running!",
        status: "Success"
    });
});

// Database connection test
app.get("/api/health", async (req, res) => {
    try {
        await db.orm.public.Admin.limit(1).all();

        res.json({
            status: "Success",
            message: "Backend and database are connected!"
        });
    } catch (error) {
        console.error("Database connection error:", error);

        res.status(500).json({
            status: "Error",
            message: "Database connection failed."
        });
    }
});

// Start server

app.listen(Number(PORT), "0.0.0.0", () => {
    console.log(`Canaanland Chapel server running on port ${PORT}`);
});


// Protected admin profile route
app.get("/api/auth/me", authenticateAdmin, async (req, res) => {
    try {
        const admin = await db.orm.public.Admin
            .where({ id: res.locals.adminId })
            .first();

        if (!admin || !admin.isActive) {
            res.status(401).json({
                status: "Error",
                message: "Administrator account not found or inactive."
            });
            return;
        }

        res.json({
            status: "Success",
            admin: {
                id: admin.id,
                fullName: admin.fullName,
                email: admin.email,
                role: admin.role
            }
        });

    } catch (error) {
        console.error("Admin profile error:", error);

        res.status(500).json({
            status: "Error",
            message: "Could not retrieve administrator details."
        });
    }
});