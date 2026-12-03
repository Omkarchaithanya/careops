import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ db: vi.fn(), catalog: vi.fn() }));
vi.mock("../db", () => ({ probeResearchDatabase: mocks.db }));
vi.mock("../_core/llm", () => ({ listLLMModels: mocks.catalog }));
import { getReadiness, resetReadiness } from "./readiness";
import { RESEARCH_MODEL } from "./prompt";
const catalog = { data: [{ id: RESEARCH_MODEL, capabilities: { builtin_tools: { web_search: { enabled: true, type: "web_search" } } } }] };
beforeEach(() => { vi.clearAllMocks(); resetReadiness(); mocks.db.mockResolvedValue(undefined); mocks.catalog.mockResolvedValue(catalog); });
describe("dependency readiness", () => {
  it("does not report ok for a missing database or budget table", async () => {
    mocks.db.mockRejectedValue(new Error("sensitive driver detail"));
    const result = await getReadiness();
    expect(result.status).toBe("unavailable");
    expect(result.database.status).toBe("unavailable");
    expect(JSON.stringify(result)).not.toContain("sensitive driver detail");
  });
  it("makes missing search capability visible even with a working DB", async () => {
    mocks.catalog.mockResolvedValue({ data: [] });
    const result = await getReadiness();
    expect(result.status).toBe("unavailable");
    expect(result.database.status).toBe("ready");
    expect(result.search.status).toBe("unavailable");
  });
  it("reports ready only after both actual dependency checks and coalesces callers", async () => {
    const results = await Promise.all([getReadiness(), getReadiness()]);
    expect(results[0].status).toBe("ok");
    expect(mocks.db).toHaveBeenCalledTimes(1);
    expect(mocks.catalog).toHaveBeenCalledTimes(1);
  });
  it("does not reuse a previous database success after connectivity fails", async () => {
    expect((await getReadiness()).status).toBe("ok");
    mocks.db.mockRejectedValue(new Error("database disconnected"));
    expect((await getReadiness()).database.status).toBe("unavailable");
    expect(mocks.catalog).toHaveBeenCalledTimes(1);
  });
});
