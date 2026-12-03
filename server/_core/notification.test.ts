import { afterEach, describe, expect, it, vi } from "vitest";
import { notifyOwner } from "./notification";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("notifyOwner logging", () => {
  it("does not log a non-2xx response body", async () => {
    vi.stubEnv("MANUS_API_URL", "https://notifications.example");
    vi.stubEnv("MANUS_API_KEY", "test-only-key");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response("responsebody-sentinel", {
          status: 503,
          statusText: "provider-status-sentinel",
        })
      )
    );
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    await expect(
      notifyOwner({ title: "Test notification", content: "Test content" })
    ).resolves.toBe(false);

    expect(warn).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledWith(
      "[Notification] Failed to notify owner (status=503)"
    );
    expect(warn.mock.calls.flat().join(" ")).not.toContain(
      "responsebody-sentinel"
    );
    expect(warn.mock.calls.flat().join(" ")).not.toContain(
      "provider-status-sentinel"
    );
  });
});
