import { describe, expect, it } from "vitest";
import { industryLabel } from "../../shared/industries";
import { assembleEvidence } from "./service";
import { researchInputSchema } from "./router";
import { SEARCH_SYSTEM_PROMPT, searchMessages } from "./prompt";

const question = "What public process guidance applies to this service?";
const publicUrl = "https://www.cms.gov/";
const quote =
  "Public process guidance should identify the responsible organization, applicable scope, and review requirements before implementation.";

const baseInput = {
  question,
  country: "US" as const,
  sourceUrls: [] as string[],
};

describe("cross-industry research contracts", () => {
  it("defaults legacy input to healthcare", () => {
    const parsed = researchInputSchema.parse(baseInput);

    expect(parsed.industry).toBe("healthcare");
    expect(industryLabel(parsed.industry)).toBe("Healthcare");
  });

  it("accepts only the shared industry enum", () => {
    expect(
      researchInputSchema.safeParse({ ...baseInput, industry: "banking" })
        .success
    ).toBe(false);
    expect(
      researchInputSchema.safeParse({ ...baseInput, industry: "finance" })
        .success
    ).toBe(true);
  });

  it("puts the requested industry label in JSON user data, not system instructions", () => {
    const [system, user] = searchMessages({
      ...baseInput,
      industry: "finance",
    });
    const data = JSON.parse(user.content as string) as {
      industry: string;
    };

    expect(system.content).toBe(SEARCH_SYSTEM_PROMPT);
    expect(system.content).not.toContain("Finance & accounting");
    expect(data.industry).toBe("Finance & accounting");
  });

  it("rejects obvious labeled account and customer values without rejecting process questions", () => {
    for (const value of [
      "bank account number: 123456789012",
      "card number: 4111111111111111",
      "IBAN: GB82 WEST 1234 5698 7654 32",
      "PAN: ABCDE1234F",
      "customer id: CUST-12345",
    ]) {
      expect(
        researchInputSchema.safeParse({
          ...baseInput,
          industry: "finance",
          question: `Please research ${value}`,
        }).success
      ).toBe(false);
    }
    expect(
      researchInputSchema.safeParse({
        ...baseInput,
        industry: "finance",
        question:
          "How do public providers document bank account validation controls?",
      }).success
    ).toBe(true);
  });

  it("continues to reject unknown input keys", () => {
    expect(
      researchInputSchema.safeParse({ ...baseInput, unexpected: true }).success
    ).toBe(false);
  });

  it("echoes industry in direct-source results without making a model call", async () => {
    const result = await assembleEvidence(
      {
        ...baseInput,
        industry: "logistics",
        sourceUrls: [publicUrl],
      },
      [{ url: publicUrl, title: "Untrusted title", quote }],
      "direct-source",
      null,
      async () => ({
        url: publicUrl,
        title: "Public source",
        text: quote,
        retrievedAt: "2026-12-03T00:00:00.000Z",
        contentHash: "test-only",
        sourceDate: null,
      })
    );

    expect(result.industry).toBe("logistics");
    expect(result.mode).toBe("direct-source");
    expect(result.status).toBe("verified-excerpts");
    expect(result.warnings.join(" ")).toContain(
      "not an independently verified classification"
    );
  });

  it("keeps direct sources inside the public HTTPS boundary", () => {
    for (const sourceUrl of [
      "http://www.cms.gov/",
      "https://127.0.0.1/",
      "https://user:password@www.cms.gov/",
      "https://example.com/",
    ]) {
      expect(
        researchInputSchema.safeParse({
          ...baseInput,
          sourceUrls: [sourceUrl],
        }).success
      ).toBe(false);
    }
  });
});
