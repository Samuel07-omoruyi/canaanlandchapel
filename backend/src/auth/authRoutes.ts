
import { Router } from "express";
import { db } from "../prisma/db.js";
import { verifyPassword, generateToken } from "./auth.js";

const router = Router();

// POST /api/auth/login
router.post("/login", async (req, res) => {
    try {
        const { email, password } = req.body as {
            email?: string;
            password?: string;
        };

        // Validate input
        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            !email.trim() ||
            !password
        ) {
            res.status(400).json({
                status: "Error",
                message: "Email and password are required."
            });
            return;
        }

        // Find administrator
        const admin = await db.orm.public.Admin
            .where({ email: email.trim().toLowerCase() })
            .first();

        if (!admin) {
            res.status(401).json({
                status: "Error",
                message: "Invalid email or password."
            });
            return;
        }

        // Check account status
        if (!admin.isActive) {
            res.status(403).json({
                status: "Error",
                message: "This administrator account is inactive."
            });
            return;
        }

        // Verify password
        const passwordIsValid = await verifyPassword(
            password,
            admin.passwordHash
        );

        if (!passwordIsValid) {
            res.status(401).json({
                status: "Error",
                message: "Invalid email or password."
            });
            return;
        }

        // Generate login token
        const token = generateToken(String(admin.id));

        res.json({
            status: "Success",
            message: "Login successful.",
            token,
            admin: {
                id: admin.id,
                fullName: admin.fullName,
                email: admin.email,
                role: admin.role
            }
        });

    } catch (error) {
        console.error("Admin login error:", error);

        res.status(500).json({
            status: "Error",
            message: "An error occurred during login."
        });
    }
});

export default router;
