
import express from "express";
import cors from "cors";
import "dotenv/config";

import { db } from "./src/prisma/db.js";
import authRoutes from "./src/auth/authRoutes.js";
import { authenticateAdmin } from "./src/auth/authMiddleware.js";
import eventRoutes from "./src/events/eventRoutes.js";
import announcementRoutes from "./src/announcements/announcementRoutes.js";
import sermonRoutes from "./src/sermons/sermonRoutes.js";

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


// Protected admin test route
app.get("/api/auth/me", authenticateAdmin, (req, res) => {
    res.json({
        status: "Success",
        message: "You are authenticated!",
        adminId: res.locals.adminId
    });
});
