import { afterEach, describe, expect, it, vi } from "vitest";
import {
  invokeLLM,
  listLLMModels,
  readBoundedProviderBody,
} from "../_core/llm";

vi.mock("../_core/env", () => ({
  ENV: {
    forgeApiUrl: "https://api.example.invalid",
    forgeApiKey: "test-only-not-a-credential",
  },
}));
afterEach(() => vi.unstubAllGlobals());

describe("bounded provider bodies", () => {
  it("rejects an oversized successful model response without a second call", async () => {
    const mock = vi
      .fn()
      .mockResolvedValue(new Response("x".repeat(256_001), { status: 200 }));
    vi.stubGlobal("fetch", mock);
    await expect(invokeLLM({ messages: [], maxRetries: 0 })).rejects.toThrow(
      "safe size limit"
    );
    expect(mock).toHaveBeenCalledTimes(1);
  });
  it("rejects an oversized catalog response", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(new Response("x".repeat(256_001), { status: 200 }))
    );
    await expect(listLLMModels()).rejects.toThrow("safe size limit");
  });
  it("rejects an oversized error body before including it in an exception", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(new Response("x".repeat(16_385), { status: 401 }))
    );
    await expect(invokeLLM({ messages: [], maxRetries: 0 })).rejects.toThrow(
      "safe size limit"
    );
  });
  it("checks declared size and still bounds bodies without Content-Length", async () => {
    await expect(
      readBoundedProviderBody(
        new Response("short", { headers: { "content-length": "1000" } }),
        20
      )
    ).rejects.toThrow("safe size limit");
    await expect(
      readBoundedProviderBody(new Response("x".repeat(21)), 20)
    ).rejects.toThrow("safe size limit");
    expect(
      await readBoundedProviderBody(new Response('{"sources":[]}'), 20)
    ).toBe('{"sources":[]}');
  });
});
