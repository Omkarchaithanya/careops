import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { VerifiedEvidence } from "@shared/research";
import { EvidenceCard } from "./EvidenceView";

function evidence(
  verification: VerifiedEvidence["verification"]
): VerifiedEvidence {
  return {
    id: `source-${verification}`,
    url: "https://example.test/policy",
    title: "Official policy",
    domain: "example.test",
    quote: "The source states the applicable public policy.",
    context: "The surrounding source context.",
    retrievedAt: "2026-12-03T03:00:00.000Z",
    contentHash: "test-hash",
    sourceDate: null,
    verification,
  };
}

describe("EvidenceCard provenance labels", () => {
  it.each([
    ["exact-source-match", "Exact source match"],
    ["direct-source-extract", "Direct source extract"],
  ] as const)("renders %s as %s", (verification, label) => {
    const html = renderToStaticMarkup(
      createElement(EvidenceCard, {
        evidence: evidence(verification),
        index: 0,
      })
    );

    expect(html).toContain(label);
    expect(html).not.toContain("Source match");
  });
});
