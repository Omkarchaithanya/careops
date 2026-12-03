import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { extractSource } from "./source";
import { assembleEvidence } from "./service";

const url = "https://www.cms.gov/";
const quote =
  "Subject to that condition, payers have a maximum of 72 hours to respond to an expedited request and seven calendar days to respond to a standard request after receiving the request.";

describe("review regressions", () => {
  it("retains harmless article content in an ASP.NET form without controls or scripts", () => {
    const page = extractSource(
      `<title>Public source</title><form><article><p>${quote}</p><p>Check the actual payer scope.</p></article><input value="secret-test-only"/><button>Submit</button><script>throw new Error('not executed')</script></form>`,
      "text/html",
      url
    );
    expect(page.text).toContain(quote);
    expect(page.text).not.toContain("secret-test-only");
    expect(page.text).toContain("request. Check");
  });
  it("unsafe model candidates are not fetched or turned into verified evidence", async () => {
    const result = await assembleEvidence(
      {
        question: "What are public prior authorization requirements?",
        country: "IN",
        sourceUrls: [],
      },
      [{ url: "javascript:alert(1)", title: "", quote }],
      "live-search",
      null,
      async () => {
        throw new Error("Must never be called");
      }
    );
    expect(result.evidence).toHaveLength(0);
    expect(result.rejectedSources).toHaveLength(1);
    const client = readFileSync(
      new URL("../../client/src/research/Research.tsx", import.meta.url),
      "utf8"
    );
    expect(client).not.toContain("href={source.url}");
  });
  it("a requested India scope never makes a verified CMS quote verified India jurisdiction", async () => {
    const result = await assembleEvidence(
      {
        question: "What are public prior authorization requirements?",
        country: "IN",
        sourceUrls: [url],
      },
      [{ url, title: "", quote }],
      "direct-source",
      null,
      async () => ({
        url,
        title: "CMS",
        text: quote,
        retrievedAt: new Date().toISOString(),
        contentHash: "test-only",
        sourceDate: null,
      })
    );
    expect(result.warnings.join(" ")).toContain(
      "not an independently verified jurisdiction"
    );
  });
});
