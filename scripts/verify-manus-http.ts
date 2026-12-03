import "dotenv/config";
import assert from "node:assert/strict";
import mysql from "mysql2/promise";

const base = "http://127.0.0.1:3000";
const connection = await mysql.createConnection({ uri: process.env.DATABASE_URL, connectTimeout: 3000 });
async function attempts() {
  const [rows] = await connection.query<mysql.RowDataPacket[]>("SELECT COALESCE(SUM(attempts), 0) AS attempts FROM careops_research_budgets");
  return Number(rows[0].attempts);
}
async function request(path: string, options: RequestInit = {}) {
  const response = await fetch(`${base}${path}`, { ...options, signal: AbortSignal.timeout(10_000) });
  const body = await response.json();
  return { response, body };
}
function post(input: unknown, headers: Record<string,string> = {}): RequestInit {
  return { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify({ json: input }) };
}
try {
  const before = await attempts();
  const health = await request("/api/health");
  assert.equal(health.body.operationsEnabled, false);
  assert.equal(health.body.database.status, "ready");
  assert.equal(health.response.status, health.body.status === "ok" ? 200 : 503);
  assert.ok(["ready", "unavailable"].includes(health.body.search.status));
  assert.equal(health.response.headers.get("cache-control"), "no-store");
  console.log(`PASS health: HTTP ${health.response.status}; database=${health.body.database.status}; search=${health.body.search.status}; operations=false`);

  const paused = await request("/api/trpc/care.bootstrap");
  assert.equal(paused.response.status, 403);
  assert.match(JSON.stringify(paused.body), /Operational workflows are paused/);
  console.log("PASS actual paused care.bootstrap: HTTP 403 with paused message");

  const input = { question: "What public outsourcing process controls apply?", country: "BOTH", industry: "healthcare", sourceUrls: [] };
  for (const headers of ([{}, { origin: base, "sec-fetch-site": "same-origin", "sec-fetch-mode": "cors", "sec-fetch-dest": "empty" }] as Array<Record<string, string>>)) {
    const denied = await request("/api/trpc/research.answer", post(input, headers));
    assert.equal(denied.response.status, 401);
  }
  console.log("PASS anonymous raw and metadata-spoofed research calls: HTTP 401");

  const planning = await request("/api/trpc/planning.get");
  assert.equal(planning.response.status, 401);
  const importDenied = await request("/api/trpc/planning.command", post({ revision: 0, action: { type: "import", json: JSON.stringify({ version: 1, kind: "careops-planning-export", exportedAt: new Date().toISOString(), notice: "No records", items: [] }) } }));
  assert.equal(importDenied.response.status, 401);
  console.log("PASS unauthenticated planning read/import: HTTP 401; no data written");

  const access = await request("/api/trpc/auth.access");
  assert.equal(access.response.status, 200);
  assert.match(JSON.stringify(access.body), /"signedIn":false/);
  assert.match(JSON.stringify(access.body), /"csrfToken":null/);
  console.log("PASS unauthenticated access status: no spend authorization or request token");

  const routes = await request("/manus-routes.json");
  assert.equal(routes.response.status, 200);
  assert.equal(routes.body.routes.length, 6);
  console.log("PASS route manifest: six actual page routes, JSON response");

  assert.equal(await attempts(), before);
  console.log("PASS research attempt totals unchanged: no research admission or model request");
} catch (error) {
  console.error("HTTP proof failed:", error instanceof assert.AssertionError ? error.message : "Dependency or request failure (details suppressed)");
  process.exitCode = 1;
} finally { await connection.end(); }
