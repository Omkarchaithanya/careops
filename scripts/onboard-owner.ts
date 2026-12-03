import "dotenv/config";
import { createHash, randomUUID } from "node:crypto";
import mysql from "mysql2/promise";

// Deferred operator action only. Never run from startup or public research.
const email = process.env.CAREOPS_BOOTSTRAP_OWNER_EMAIL?.trim().toLowerCase();
const tenantId = process.env.CAREOPS_REAL_TENANT_ID?.trim();
if (
  !email ||
  !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ||
  /\.(invalid|example|test)$/.test(email)
)
  throw new Error("An actual explicitly selected owner email is required");
if (!tenantId || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,95}$/.test(tenantId))
  throw new Error("An actual existing CAREOPS_REAL_TENANT_ID is required");
if (!process.env.DATABASE_URL) throw new Error("Database is not configured");
const c = await mysql.createConnection(process.env.DATABASE_URL);
try {
  await c.beginTransaction();
  const [rows] = await c.query<mysql.RowDataPacket[]>(
    "SELECT state FROM careops_tenant_states WHERE tenantId = ? FOR UPDATE",
    [tenantId]
  );
  if (!rows[0])
    throw new Error(
      "The selected real workspace does not exist; no workspace will be invented"
    );
  const state =
    typeof rows[0].state === "string"
      ? JSON.parse(rows[0].state)
      : rows[0].state;
  if (
    state?.tenant?.id !== tenantId ||
    !["US", "IN"].includes(state?.tenant?.country) ||
    /seed|synthetic|demo|fixture/i.test(state?.tenant?.seedVersion ?? "") ||
    /synthetic|example\.invalid/i.test(JSON.stringify(state))
  )
    throw new Error(
      "Synthetic or unverified workspace state cannot receive live owner grants"
    );
  const existing = await c.query<mysql.RowDataPacket[]>(
    "SELECT id FROM careops_memberships WHERE tenantId = ? AND email = ? FOR UPDATE",
    [tenantId, email]
  );
  if (existing[0].length)
    throw new Error(
      "A membership already exists; review it explicitly instead of overwriting its role"
    );
  const id = `${tenantId}-owner-${createHash("sha256").update(email).digest("hex").slice(0, 16)}-${randomUUID().slice(0, 8)}`;
  await c.query(
    "INSERT INTO careops_memberships (id, tenantId, userId, email, role, skills, clientIds, status, createdAt, updatedAt) VALUES (?, ?, NULL, ?, 'tenant_admin', ?, ?, 'invited', NOW(), NOW())",
    [id, tenantId, email, JSON.stringify([]), JSON.stringify([])]
  );
  await c.commit();
  console.log(
    "Explicit real-workspace invitation stored. No email was sent and operational activation remains a separate reviewed milestone."
  );
} catch (error) {
  await c.rollback();
  throw error;
} finally {
  await c.end();
}
