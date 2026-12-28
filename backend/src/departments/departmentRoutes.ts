
import { Router } from "express";
import { Pool } from "pg";
import { authenticateAdmin } from "../auth/authMiddleware.js";

const router = Router();

const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

// GET all active departments (public)
router.get("/", async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT id, name, description, "leaderName"
             FROM "Department"
             WHERE "isActive" = true
             ORDER BY name ASC`
        );

        res.json({
            status: "Success",
            count: result.rows.length,
            data: result.rows
        });

    } catch (error) {
        console.error("Fetch departments error:", error);

        res.status(500).json({
            status: "Error",
            message: "Unable to fetch departments."
        });
    }
});

// GET all departments (admin only)
router.get("/admin/all", authenticateAdmin, async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT *
             FROM "Department"
             ORDER BY name ASC`
        );

        res.json({
            status: "Success",
            count: result.rows.length,
            data: result.rows
        });

    } catch (error) {
        console.error("Admin fetch departments error:", error);

        res.status(500).json({
            status: "Error",
            message: "Unable to fetch all departments."
        });
    }
});

// POST create department (admin only)
router.post("/", authenticateAdmin, async (req, res) => {
    try {
        const { name, description, leaderName } = req.body;

        if (typeof name !== "string" || !name.trim()) {
            res.status(400).json({
                status: "Error",
                message: "Department name is required."
            });
            return;
        }

        const result = await pool.query(
            `INSERT INTO "Department"
                (name, description, "leaderName", "isActive", "updatedAt")
             VALUES ($1, $2, $3, true, NOW())
             RETURNING *`,
            [
                name.trim(),
                typeof description === "string" ? description.trim() || null : null,
                typeof leaderName === "string" ? leaderName.trim() || null : null
            ]
        );

        res.status(201).json({
            status: "Success",
            message: "Department created successfully.",
            data: result.rows[0]
        });

    } catch (error: any) {
        console.error("Create department error:", error);

        if (error.code === "23505") {
            res.status(409).json({
                status: "Error",
                message: "A department with this name already exists."
            });
            return;
        }

        res.status(500).json({
            status: "Error",
            message: "Unable to create department."
        });
    }
});

// PUT update department (admin only)
router.put("/:id", authenticateAdmin, async (req, res) => {
    try {
        const departmentId = Number(req.params.id);
        const { name, description, leaderName } = req.body;

        if (!Number.isInteger(departmentId) || departmentId <= 0) {
            res.status(400).json({
                status: "Error",
                message: "Invalid department ID."
            });
            return;
        }

        if (typeof name !== "string" || !name.trim()) {
            res.status(400).json({
                status: "Error",
                message: "Department name is required."
            });
            return;
        }

        const result = await pool.query(
            `UPDATE "Department"
             SET name = $1,
                 description = $2,
                 "leaderName" = $3,
                 "updatedAt" = NOW()
             WHERE id = $4
             RETURNING *`,
            [
                name.trim(),
                typeof description === "string" ? description.trim() || null : null,
                typeof leaderName === "string" ? leaderName.trim() || null : null,
                departmentId
            ]
        );

        if (result.rows.length === 0) {
            res.status(404).json({
                status: "Error",
                message: "Department not found."
            });
            return;
        }

        res.json({
            status: "Success",
            message: "Department updated successfully.",
            data: result.rows[0]
        });

    } catch (error: any) {
        console.error("Update department error:", error);

        if (error.code === "23505") {
            res.status(409).json({
                status: "Error",
                message: "A department with this name already exists."
            });
            return;
        }

        res.status(500).json({
            status: "Error",
            message: "Unable to update department."
        });
    }
});

// PATCH activate or deactivate department (admin only)
router.patch("/:id/active", authenticateAdmin, async (req, res) => {
    try {
        const departmentId = Number(req.params.id);
        const { isActive } = req.body;

        if (!Number.isInteger(departmentId) || departmentId <= 0) {
            res.status(400).json({
                status: "Error",
                message: "Invalid department ID."
            });
            return;
        }

        if (typeof isActive !== "boolean") {
            res.status(400).json({
                status: "Error",
                message: "isActive must be true or false."
            });
            return;
        }

        const result = await pool.query(
            `UPDATE "Department"
             SET "isActive" = $1,
                 "updatedAt" = NOW()
             WHERE id = $2
             RETURNING *`,
            [isActive, departmentId]
        );

        if (result.rows.length === 0) {
            res.status(404).json({
                status: "Error",
                message: "Department not found."
            });
            return;
        }

        res.json({
            status: "Success",
            message: "Department status updated successfully.",
            data: result.rows[0]
        });

    } catch (error) {
        console.error("Update department status error:", error);

        res.status(500).json({
            status: "Error",
            message: "Unable to update department status."
        });
    }
});

// DELETE department (admin only)
router.delete("/:id", authenticateAdmin, async (req, res) => {
    try {
        const departmentId = Number(req.params.id);

        if (!Number.isInteger(departmentId) || departmentId <= 0) {
            res.status(400).json({
                status: "Error",
                message: "Invalid department ID."
            });
            return;
        }

        const result = await pool.query(
            `DELETE FROM "Department"
             WHERE id = $1
             RETURNING id, name`,
            [departmentId]
        );

        if (result.rows.length === 0) {
            res.status(404).json({
                status: "Error",
                message: "Department not found."
            });
            return;
        }

        res.json({
            status: "Success",
            message: "Department deleted successfully.",
            data: result.rows[0]
        });

    } catch (error) {
        console.error("Delete department error:", error);

        res.status(500).json({
            status: "Error",
            message: "Unable to delete department. It may have existing members."
        });
    }
});

export default router;
