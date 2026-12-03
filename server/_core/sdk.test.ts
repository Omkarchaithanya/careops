import { afterEach, describe, expect, it, vi } from "vitest";

const axiosMocks = vi.hoisted(() => ({
  create: vi.fn(() => ({ post: vi.fn() })),
}));

vi.mock("axios", () => ({
  default: { create: axiosMocks.create },
}));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.resetModules();
  axiosMocks.create.mockClear();
});

describe("OAuth SDK initialization logging", () => {
  it("does not log the configured OAuth URL", async () => {
    const oauthUrl =
      "https://oauth.example.test/authorize?username=url-user-sentinel&query=url-query-sentinel";
    vi.stubEnv("MANUS_OAUTH_API_URL", oauthUrl);
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    await import("./sdk");

    expect(axiosMocks.create).toHaveBeenCalledOnce();
    expect(axiosMocks.create).toHaveBeenCalledWith(
      expect.objectContaining({ baseURL: oauthUrl })
    );
    expect(log.mock.calls.flat().join(" ")).not.toContain(oauthUrl);
    expect(log.mock.calls.flat().join(" ")).not.toContain(
      "url-user-sentinel"
    );
    expect(log.mock.calls.flat().join(" ")).not.toContain(
      "url-query-sentinel"
    );
    expect(error).not.toHaveBeenCalled();
  });
});
