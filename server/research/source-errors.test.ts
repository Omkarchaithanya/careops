import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  reserve: vi.fn(),
  release: vi.fn(),
  retrieve: vi.fn(),
  receipt: vi.fn(),
  invoke: vi.fn(),
  capability: vi.fn(),
}));
vi.mock("./budget", async original => ({
  ...(await original<typeof import("./budget")>()),
  reserveResearch: mocks.reserve,
  releaseResearch: mocks.release,
}));
vi.mock("./source", async original => ({
  ...(await original<typeof import("./source")>()),
  retrieveSource: mocks.retrieve,
}));
vi.mock("../planning/store", () => ({ saveResearchReceipt: mocks.receipt }));
vi.mock("../_core/llm", () => ({ invokeLLM: mocks.invoke }));
vi.mock("./readiness", () => ({ ensureSearchCapability: mocks.capability }));

import { researchRouter } from "./router";
import { issueBrowserToken } from "../_core/browserGuard";
import type { TrpcContext } from "../_core/context";
import { SAFE_RESEARCH_MESSAGES } from "./errors";

const source = "https://www.cms.gov/";
const input = {
  question: "What public outsourcing controls apply?",
  country: "US" as const,
  sourceUrls: [source],
};
function browser(role = "user") {
  const context = {
    user: { id: 1, role, openId: "unit-only-existing-principal" },
    req: {
      headers: {
        host: "careops.test",
        origin: "https://careops.test",
        "sec-fetch-site": "same-origin",
        "sec-fetch-mode": "cors",
        "sec-fetch-dest": "empty",
        authorization: "Bearer unit-only-session",
      },
      socket: {},
    },
    res: {},
  } as unknown as TrpcContext;
  context.req.headers["x-careops-csrf"] = issueBrowserToken(context);
  return researchRouter.createCaller(context);
}
const page = (text: string) => ({
  url: source,
  title: "Unit-only source metadata",
  text,
  retrievedAt: "2026-12-04T09:00:00.000Z",
  contentHash: "unit-only-hash",
  sourceDate: null,
});

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("MANUS_JWT_SECRET", "unit-only-not-deployed");
  vi.stubEnv("MANUS_PROJECT_ID", "unit-only-project");
  vi.stubEnv("OWNER_OPEN_ID", "");
  mocks.reserve.mockResolvedValue({
    id: "unit-only-lease",
    bucketId: "active",
  });
  mocks.release.mockResolvedValue(undefined);
  mocks.receipt.mockResolvedValue(undefined);
  mocks.capability.mockResolvedValue(undefined);
});
afterEach(() => vi.unstubAllEnvs());

describe("real research service to router safe failure wiring", () => {
  it.each([
    "Source website did not permit retrieval",
    "Source DNS resolves to a private or reserved address",
    "Unsupported source format; PDF/protected sources cannot be verified",
    "Source retrieval timed out",
    "private provider body secret sentinel",
  ])("maps retrieval failure through actual assembly: %s", async reason => {
    mocks.retrieve.mockRejectedValueOnce(new Error(reason));
    await expect(browser().answer(input)).rejects.toMatchObject({
      code: "BAD_REQUEST",
      message: SAFE_RESEARCH_MESSAGES.source,
    });
    expect(mocks.release).toHaveBeenCalledTimes(1);
    expect(mocks.receipt).not.toHaveBeenCalled();
    expect(mocks.invoke).not.toHaveBeenCalled();
  });

  it("rejects a real private-URL validation failure before admission", async () => {
    const failure = await browser()
      .answer({ ...input, sourceUrls: ["https://127.0.0.1/"] })
      .catch(error => error);
    expect(failure.code).toBe("BAD_REQUEST");
    expect(failure.message).toContain(SAFE_RESEARCH_MESSAGES.source);
    expect(mocks.reserve).not.toHaveBeenCalled();
    expect(mocks.retrieve).not.toHaveBeenCalled();
  });

  it("keeps accessible sources with no matching passage as an honest no-answer result", async () => {
    mocks.retrieve.mockResolvedValueOnce(
      page("A completely unrelated botanical passage about trees and leaves.")
    );
    const answer = await browser().answer(input);
    expect(answer.status).toBe("no-verified-answer");
    expect(answer.evidence).toHaveLength(0);
    expect(answer.rejectedSources[0].reason).toContain(
      "No clearly matching passage"
    );
  });

  it("retains partial verified direct-source evidence when another source fails", async () => {
    mocks.retrieve
      .mockResolvedValueOnce(
        page(
          "Public outsourcing controls apply to public business process research. Review all public outsourcing controls before making business decisions."
        )
      )
      .mockRejectedValueOnce(
        new Error("Source website did not permit retrieval")
      );
    const answer = await browser().answer({
      ...input,
      sourceUrls: [source, "https://www.hhs.gov/"],
    });
    expect(answer.status).toBe("verified-excerpts");
    expect(answer.evidence).toHaveLength(1);
    expect(answer.rejectedSources).toHaveLength(1);
    expect(mocks.receipt).toHaveBeenCalledTimes(1);
    expect(mocks.invoke).not.toHaveBeenCalled();
  });

  it("maps a real service-level provider rejection without exposing its body", async () => {
    mocks.invoke.mockRejectedValueOnce(
      new Error("private provider body secret sentinel")
    );
    await expect(
      browser("admin").answer({ ...input, sourceUrls: [] })
    ).rejects.toMatchObject({
      code: "SERVICE_UNAVAILABLE",
      message: SAFE_RESEARCH_MESSAGES.provider,
    });
    expect(mocks.release).toHaveBeenCalledTimes(1);
    expect(mocks.retrieve).not.toHaveBeenCalled();
  });
});
