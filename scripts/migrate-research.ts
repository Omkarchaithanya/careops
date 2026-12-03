import "dotenv/config";
import { readFile } from "node:fs/promises";
import mysql from "mysql2/promise";

if (!process.env.DATABASE_URL)
  throw new Error("Managed database is not configured");
const connection = await mysql.createConnection(process.env.DATABASE_URL);
try {
  const ddl = await readFile(
    new URL("../drizzle/research-budget.sql", import.meta.url),
    "utf8"
  );
  await connection.query(ddl);
  console.log(
    "Research budget table is ready. No operational cases, tenants or invitations were created."
  );
} finally {
  await connection.end();
}
