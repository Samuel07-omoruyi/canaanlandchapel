
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

const JWT_SECRET: string = process.env.JWT_SECRET || "";

if (!JWT_SECRET) {
    throw new Error("JWT_SECRET is missing from environment variables.");
}

// Hash an administrator's password
export async function hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, 12);
}

// Compare a login password with its stored hash
export async function verifyPassword(
    password: string,
    hashedPassword: string
): Promise<boolean> {
    return bcrypt.compare(password, hashedPassword);
}

// Generate an authentication token
export function generateToken(adminId: string): string {
    return jwt.sign(
        { adminId },
        JWT_SECRET,
        { expiresIn: "1d" }
    );
}
