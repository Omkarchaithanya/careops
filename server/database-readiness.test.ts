import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ query: vi.fn(), execute: vi.fn(), pool: vi.fn() }));
vi.mock("mysql2/promise", () => ({ default: { createPool: mocks.pool } }));
beforeEach(() => {
  vi.resetModules(); vi.clearAllMocks();
  vi.stubEnv("DATABASE_URL", "unit-test-db-not-a-connection-string");
  mocks.query.mockResolvedValue([[], []]);
  mocks.pool.mockImplementation(() => ({ query: mocks.query, execute: mocks.execute }));
});
afterEach(() => vi.unstubAllEnvs());
describe("actual pooled readiness probes", () => {
  it("rejects missing DB configuration without pretending pool creation is connectivity", async () => {
    vi.stubEnv("DATABASE_URL", "");
    const { probeResearchDatabase } = await import("./db");
    await expect(probeResearchDatabase()).rejects.toThrow("unavailable");
    expect(mocks.pool).not.toHaveBeenCalled();
  });
  it("queries the actual budget columns and fails when the table is absent", async () => {
    mocks.query.mockResolvedValueOnce([[], []]).mockRejectedValueOnce(new Error("table absent"));
    const { probeResearchDatabase } = await import("./db");
    await expect(probeResearchDatabase()).rejects.toThrow("table absent");
    expect(mocks.query.mock.calls[1][0]).toEqual({ sql: "SELECT bucketId, attempts, leases FROM careops_research_budgets LIMIT 0", timeout: 2500 });
  });
  it("preserves managed idle-pool settings and actually reads the DB", async () => {
    const { probeResearchDatabase } = await import("./db");
    await probeResearchDatabase();
    expect(mocks.pool.mock.calls[0][0]).toMatchObject({ connectionLimit: 10, maxIdle: 5, idleTimeout: 240000, connectTimeout: 3000, queueLimit: 20 });
    expect(mocks.query.mock.calls[0][0]).toEqual({ sql: "SELECT 1", timeout: 2500 });
    expect(mocks.query).toHaveBeenCalledTimes(2);
  });
});
