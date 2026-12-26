
import "dotenv/config";
import { Pool } from "pg";
import readline from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { hashPassword } from "../src/auth/auth.js";

async function main() {
    const rl = readline.createInterface({ input: stdin, output: stdout });

    const pool = new Pool({
        connectionString: process.env.DATABASE_URL
    });

    try {
        const fullName = (await rl.question("Administrator full name: ")).trim();
        const email = (await rl.question("Administrator email: ")).trim().toLowerCase();
        const password = await rl.question("Administrator password: ");

        if (!fullName || !email || password.length < 12) {
            throw new Error("Name and email are required. Password must be at least 12 characters.");
        }

        const passwordHash = await hashPassword(password);

        const result = await pool.query(
            `INSERT INTO "Admin"
                ("fullName", email, "passwordHash", role, "isActive", "updatedAt")
             VALUES ($1, $2, $3, 'admin', true, NOW())
             RETURNING id, "fullName", email, role`,
            [fullName, email, passwordHash]
        );

        console.log("\nAdministrator created successfully!");
        console.log(result.rows[0]);

    } catch (error) {
        console.error("\nAdministrator creation failed:", error);
        process.exitCode = 1;
    } finally {
        rl.close();
        await pool.end();
    }
}

main();
