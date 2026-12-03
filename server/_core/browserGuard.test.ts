import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { canSpend, issueBrowserToken, requireBrowserMutation } from "./browserGuard";
import type { TrpcContext } from "./context";
function context() { return { user: { id: 7, openId: "real-test-principal", role: "admin" }, req: { headers: { host: "careops.test", origin: "https://careops.test", referer: "https://careops.test/work", "sec-fetch-site": "same-origin", "sec-fetch-mode": "cors", "sec-fetch-dest": "empty", authorization: "Bearer test-only-session" } }, res: {} } as unknown as TrpcContext; }
beforeEach(() => { vi.stubEnv("MANUS_JWT_SECRET", "unit-only-secret-not-deployed"); vi.stubEnv("MANUS_PROJECT_ID", "test-project"); vi.stubEnv("OWNER_OPEN_ID", ""); });
afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); });
describe("browser CSRF admission", () => {
  it("accepts same-origin session-bound browser requests", () => { const ctx = context(); ctx.req.headers["x-careops-csrf"] = issueBrowserToken(ctx); expect(() => requireBrowserMutation(ctx)).not.toThrow(); });
  it.each(["origin", "authorization", "sec-fetch-site", "x-careops-csrf"])("rejects tampering with %s", key => { const ctx = context(); ctx.req.headers["x-careops-csrf"] = issueBrowserToken(ctx); ctx.req.headers[key] = "tampered"; expect(() => requireBrowserMutation(ctx)).toThrow(); });
  it("binds token to principal and refuses Cron identities", () => { const ctx = context(); ctx.req.headers["x-careops-csrf"] = issueBrowserToken(ctx); ctx.user!.id = 8; expect(() => requireBrowserMutation(ctx)).toThrow(); ctx.user!.id = -1; expect(canSpend(ctx)).toBe(false); expect(() => issueBrowserToken(ctx)).toThrow(); });
  it("expires tokens and fails spend authorization closed for ordinary users", () => { vi.useFakeTimers(); const ctx = context(); ctx.req.headers["x-careops-csrf"] = issueBrowserToken(ctx); vi.advanceTimersByTime(16 * 60_000); expect(() => requireBrowserMutation(ctx)).toThrow(); ctx.user!.role = "user"; expect(canSpend(ctx)).toBe(false); });
});
