import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
describe("one active-only migration history", () => {
  it("journals users and additive budget/planning adoption without activating care operations", () => {
    const journal = JSON.parse(read("drizzle/meta/_journal.json"));
    expect(journal.entries.map((entry: { idx: number }) => entry.idx)).toEqual([0, 1]);
    const sql = journal.entries.map((entry: { tag: string }) => read(`drizzle/${entry.tag}.sql`)).join("\n");
    const created = [...sql.matchAll(/CREATE TABLE IF NOT EXISTS\s+`([^`]+)`/g)].map(match => match[1]).sort();
    expect(created).toEqual(["careops_research_budgets", "planning_workspaces", "research_receipts", "users"]);
    expect(sql).not.toMatch(/^\s*(DROP|ALTER|DELETE|TRUNCATE|INSERT|UPDATE)\b/im);
    expect(existsSync(new URL("../scripts/migrate-research.ts", import.meta.url))).toBe(false);
    expect(existsSync(new URL("../drizzle/research-budget.sql", import.meta.url))).toBe(false);
  });
  it("keeps snapshots and active generation aligned without a blanket push shortcut", () => {
    const snapshot = JSON.parse(read("drizzle/meta/0001_snapshot.json"));
    expect(Object.keys(snapshot.tables).sort()).toEqual(["careops_research_budgets", "planning_workspaces", "research_receipts", "users"]);
    expect(read("drizzle.config.ts")).toContain("active-schema.ts");
    const pkg = JSON.parse(read("package.json"));
    expect(pkg.scripts["db:push"]).toBeUndefined();
    expect(pkg.scripts["db:migrate"]).toBe("tsx scripts/migrate.ts");
  });
});
