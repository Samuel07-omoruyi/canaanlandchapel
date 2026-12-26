
import type { RequestHandler } from "express";
import jwt, { type JwtPayload } from "jsonwebtoken";

const JWT_SECRET: string = process.env.JWT_SECRET || "";

if (!JWT_SECRET) {
    throw new Error("JWT_SECRET is missing from environment variables.");
}

export const authenticateAdmin: RequestHandler = (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            res.status(401).json({
                status: "Error",
                message: "Authentication required."
            });
            return;
        }

        const token = authHeader.split(" ")[1];

        if (!token) {
            res.status(401).json({
                status: "Error",
                message: "Invalid authentication token."
            });
            return;
        }

        const decoded = jwt.verify(token, JWT_SECRET);

        if (
            typeof decoded === "string" ||
            typeof decoded.adminId !== "string"
        ) {
            res.status(401).json({
                status: "Error",
                message: "Invalid authentication token."
            });
            return;
        }

        res.locals.adminId = decoded.adminId;

        next();

    } catch (error) {
        res.status(401).json({
            status: "Error",
            message: "Session expired or invalid token."
        });
    }
};
