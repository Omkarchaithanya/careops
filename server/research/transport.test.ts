import { afterEach, describe, expect, it, vi } from "vitest";
import { invokeLLM } from "../_core/llm";
import { pausedOperationsRouter } from "./paused-operations";

vi.mock("../_core/env", () => ({
  ENV: {
    forgeApiUrl: "https://api.example.invalid",
    forgeApiKey: "test-only-not-a-credential",
  },
}));
afterEach(() => vi.unstubAllGlobals());

describe("bounded live-search transport", () => {
  it("forwards only the verified web_search request family with a GPT output cap", async () => {
    const mock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: '{"sources":[]}' } }],
          model: "gpt-6-luna",
        }),
        { status: 200 }
      )
    );
    vi.stubGlobal("fetch", mock);
    await invokeLLM({
      model: "gpt-6-luna",
      messages: [{ role: "user", content: "Public research test" }],
      tools: [{ type: "web_search" }],
      reasoning: { effort: "low" },
      max_completion_tokens: 900,
      maxRetries: 0,
      timeoutMs: 1000,
    });
    expect(mock).toHaveBeenCalledTimes(1);
    const body = JSON.parse(mock.mock.calls[0][1].body);
    expect(body.tools).toEqual([{ type: "web_search" }]);
    expect(body.max_completion_tokens).toBe(900);
    expect(body.max_tokens).toBeUndefined();
    expect(body.response_format).toBeUndefined();
  });
  it("does not retry even a transient provider failure in research mode", async () => {
    const mock = vi
      .fn()
      .mockResolvedValue(new Response("Unavailable", { status: 503 }));
    vi.stubGlobal("fetch", mock);
    await expect(
      invokeLLM({ model: "gpt-6-luna", messages: [], maxRetries: 0 })
    ).rejects.toThrow();
    expect(mock).toHaveBeenCalledTimes(1);
  });
  it("keeps legacy operational APIs inaccessible for both anonymous and authenticated callers", async () => {
    for (const user of [null, { id: 1, role: "admin" }]) {
      const caller = pausedOperationsRouter.createCaller({ user } as any);
      await expect(caller.bootstrap()).rejects.toThrow("paused");
      await expect(
        caller.snapshot({ tenantId: "tenant-us-atlas" })
      ).rejects.toThrow("paused");
    }
  });
});
