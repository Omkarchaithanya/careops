import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ reserve: vi.fn(), release: vi.fn(), answer: vi.fn() }));
vi.mock("./budget", async original => ({ ...await original<typeof import("./budget")>(), reserveResearch: mocks.reserve, releaseResearch: mocks.release }));
vi.mock("./service", () => ({ answerResearch: mocks.answer }));
import { researchRouter } from "./router";
import { issueBrowserToken } from "../_core/browserGuard";
import type { TrpcContext } from "../_core/context";
const input = { question: "What public outsourcing controls apply?", country: "US" as const, sourceUrls: [] };
const ctx = (user: unknown = null, headers: Record<string,string> = {}) => ({ user, req: { headers, socket: { remoteAddress: "shared-proxy" } }, res: {} }) as TrpcContext;
function browser(id = 1, role = "admin") {
  const context = ctx({ id, role, openId: `test-principal-${id}` }, { host: "careops.test", origin: "https://careops.test", "sec-fetch-site": "same-origin", "sec-fetch-mode": "cors", "sec-fetch-dest": "empty", authorization: "Bearer test-only-session" });
  context.req.headers["x-careops-csrf"] = issueBrowserToken(context);
  return context;
}
beforeEach(() => { vi.clearAllMocks(); vi.stubEnv("MANUS_JWT_SECRET", "unit-only-not-deployed"); vi.stubEnv("MANUS_PROJECT_ID", "test-project"); vi.stubEnv("OWNER_OPEN_ID", ""); mocks.reserve.mockResolvedValue({ id: "lease", bucketId: "active" }); mocks.answer.mockResolvedValue({ status: "no-verified-answer" }); });
afterEach(() => vi.unstubAllEnvs());
describe("research admission boundary", () => {
  it("rejects anonymous raw callers before budget admission or model work", async () => {
    await expect(researchRouter.createCaller(ctx()).answer(input)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(mocks.reserve).not.toHaveBeenCalled(); expect(mocks.answer).not.toHaveBeenCalled();
  });
  it("does not trust Sec-Fetch-Site alone or a logged-in raw client", async () => {
    await expect(researchRouter.createCaller(ctx({ id: 1, role: "admin", openId: "test" }, { "sec-fetch-site": "same-origin" })).answer(input)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mocks.reserve).not.toHaveBeenCalled();
  });
  it("refuses paid allowance to ordinary signed-in browsers before admission", async () => {
    await expect(researchRouter.createCaller(browser(1, "user")).answer(input)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mocks.reserve).not.toHaveBeenCalled(); expect(mocks.answer).not.toHaveBeenCalled();
  });
  it("keys caps by real authenticated principal rather than a shared proxy", async () => {
    await researchRouter.createCaller(browser(1)).answer(input);
    await researchRouter.createCaller(browser(2)).answer(input);
    expect(mocks.reserve.mock.calls.map(c => c[0])).toEqual(["manus-user:1:test-principal-1", "manus-user:2:test-principal-2"]);
    expect(mocks.release).toHaveBeenCalledTimes(2);
  });
  it("retains admitted attempt accounting and releases concurrency on provider failure", async () => {
    mocks.answer.mockRejectedValue(new Error("private provider failure"));
    await expect(researchRouter.createCaller(browser()).answer(input)).rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE" });
    expect(mocks.reserve).toHaveBeenCalledTimes(1);
    expect(mocks.release).toHaveBeenCalledTimes(1);
    expect(mocks.answer).toHaveBeenCalledTimes(1);
  });
  it("allows authenticated direct-source inspection without a paid grant", async () => {
    await researchRouter.createCaller(browser(1, "user")).answer({ ...input, sourceUrls: ["https://www.cms.gov/"] });
    expect(mocks.reserve).toHaveBeenCalledTimes(1);
  });
});
