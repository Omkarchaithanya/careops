import { describe, expect, it } from "vitest";
import { assembleEvidence, evidenceWarnings } from "./service";
import { parseCandidates } from "./prompt";
import { researchInputSchema } from "./router";
import { bucketKeys, checkBudget, ResearchLimitError } from "./budget";

const url =
  "https://www.cms.gov/initiatives/burden-reduction/overview/interoperability/frequently-asked-questions/improving-prior-authorization-processes";
const quote =
  "Subject to that condition, payers have a maximum of 72 hours to respond to an expedited (i.e., urgent) request and seven calendar days to respond to a standard (i.e., non-urgent) request after receiving the request.";
const page = {
  url,
  title: "Improving Prior Authorization Processes | CMS",
  text: quote,
  retrievedAt: "2026-12-03T02:56:06.000Z",
  contentHash: "test-only",
  sourceDate: null,
};
const input = {
  question: "What are CMS prior authorization response deadlines?",
  country: "US" as const,
  sourceUrls: [],
};

describe("evidence assembly", () => {
  it("renders only verified text and fetched metadata, not invented candidate titles", async () => {
    const result = await assembleEvidence(
      input,
      [{ url, title: "Untrusted model title", quote }],
      "live-search",
      "test-only-model",
      async () => page
    );
    expect(result.status).toBe("verified-excerpts");
    expect(result.evidence[0].title).toBe(page.title);
    expect(result.evidence[0].quote).toBe(quote);
    expect(result.model).toBe("test-only-model");
  });
  it("returns no answer if every candidate fails quotation matching", async () => {
    const result = await assembleEvidence(
      input,
      [{ url, title: "CMS", quote: quote.replace("72", "24") }],
      "live-search",
      "test-only-model",
      async () => page
    );
    expect(result.status).toBe("no-verified-answer");
    expect(result.evidence).toHaveLength(0);
    expect(result.rejectedSources).toHaveLength(1);
  });
  it("does not substitute remembered facts after network failure", async () => {
    const result = await assembleEvidence(
      input,
      [{ url, title: "CMS", quote }],
      "live-search",
      "test-only-model",
      async () => {
        throw new Error("Source retrieval timed out");
      }
    );
    expect(result.evidence).toHaveLength(0);
    expect(result.rejectedSources[0].reason).toContain("timed out");
  });
  it("retains verified evidence and identifies partial failure", async () => {
    const other = "https://www.hhs.gov/";
    const result = await assembleEvidence(
      input,
      [
        { url, title: "", quote },
        { url: other, title: "", quote },
      ],
      "live-search",
      null,
      async requested => {
        if (requested !== url) throw new Error("Unavailable");
        return page;
      }
    );
    expect(result.evidence).toHaveLength(1);
    expect(result.warnings.join(" ")).toContain("incomplete");
  });
  it("rejects invented shape fields and overlarge candidate lists", () => {
    expect(() =>
      parseCandidates(JSON.stringify({ sources: [], answer: "invented" }))
    ).toThrow();
    expect(() =>
      parseCandidates(
        JSON.stringify({ sources: Array(5).fill({ url, title: "CMS", quote }) })
      )
    ).toThrow();
    expect(parseCandidates('```json\n{"sources":[]}\n```')).toEqual([]);
  });
  it("accepts both jurisdictions and direct public URLs", () => {
    expect(
      researchInputSchema.parse({ ...input, country: "IN", sourceUrls: [url] })
        .country
    ).toBe("IN");
    expect(
      researchInputSchema.parse({ ...input, country: "BOTH" }).country
    ).toBe("BOTH");
  });
  it("rejects unknown fields, private URLs, inline URLs and identifiers", () => {
    expect(
      researchInputSchema.safeParse({ ...input, role: "admin" }).success
    ).toBe(false);
    expect(
      researchInputSchema.safeParse({
        ...input,
        sourceUrls: ["https://127.0.0.1/"],
      }).success
    ).toBe(false);
    expect(
      researchInputSchema.safeParse({
        ...input,
        question: "Please retrieve https://localhost/secret",
      }).success
    ).toBe(false);
    expect(
      researchInputSchema.safeParse({
        ...input,
        question: "Please research patient name and clinical coverage",
      }).success
    ).toBe(false);
  });
});

describe("durable budget decisions", () => {
  it("rejects app/day, caller/hour and concurrent exhaustion", () => {
    expect(() => checkBudget(20, 0, [], 10)).toThrow(ResearchLimitError);
    expect(() => checkBudget(0, 4, [], 10)).toThrow(ResearchLimitError);
    expect(() =>
      checkBudget(
        0,
        0,
        [
          { id: "a", expiresAt: 20 },
          { id: "b", expiresAt: 20 },
        ],
        10
      )
    ).toThrow(ResearchLimitError);
    expect(checkBudget(0, 0, [{ id: "a", expiresAt: 5 }], 10)).toEqual([]);
  });
  it("does not persist the caller address in a bucket key", () => {
    expect(
      bucketKeys("127.0.0.1", Date.parse("2026-12-03T02:56:06Z")).caller
    ).not.toContain("127.0.0.1");
  });
});
