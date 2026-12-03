import "dotenv/config";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";

if (!process.env.DATABASE_URL) {
  console.error("Managed database is not configured. No migration ran.");
  process.exitCode = 1;
} else {
  const pool = mysql.createPool({ uri: process.env.DATABASE_URL, connectionLimit: 1, connectTimeout: 5000 });
  try {
    await migrate(drizzle(pool), { migrationsFolder: new URL("../drizzle", import.meta.url).pathname });
    console.log("Committed Drizzle migration history applied. No seed or operational worker ran.");
  } catch {
    console.error("Committed migration did not complete. Database error details suppressed; inspect schema/history before retrying.");
    process.exitCode = 1;
  } finally { await pool.end(); }
}
