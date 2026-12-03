import { describe, expect, it } from "vitest";
import { researchAnswerForExport } from "../../../shared/research";
import type {
  ResearchAnswer,
  VerifiedEvidence,
} from "../../../shared/research";
import {
  answerAsMarkdown,
  evidenceCitation,
  exportFileName,
  filterHistory,
  formatDate,
  retainAnswer,
  safeMarkdownUrl,
  scopeLabel,
  toggleCompare,
  workspacePageForPath,
} from "./workspace-utils";

const evidence: VerifiedEvidence = {
  id: "source-1",
  url: "https://example.test/source/(exact) path",
  title: "Official source",
  domain: "example.test",
  quote: "An exact quote with (parentheses).",
  context: "The surrounding source context.",
  retrievedAt: "2026-12-03T03:16:59.133Z",
  contentHash: "abc123",
  sourceDate: null,
  verification: "exact-source-match",
};

function answer(overrides: Partial<ResearchAnswer> = {}): ResearchAnswer {
  return {
    id: "answer-1",
    question: "Compare prior authorization requirements",
    country: "BOTH",
    status: "verified-excerpts",
    mode: "live-search",
    searchedAt: "2026-12-03T03:16:53.603Z",
    completedAt: "2026-12-03T03:16:59.133Z",
    model: "gpt-6-luna",
    promptVersion: "public-source-extract-v1",
    evidence: [evidence],
    rejectedSources: [],
    warnings: [],
    message: "Verified excerpts only.",
    ...overrides,
  };
}

describe("workspace utilities", () => {
  it("resolves all six workspace routes and their trailing-slash deep links", () => {
    for (const [path, page] of [
      ["/", "research"],
      ["/industries", "industries"],
      ["/work", "work"],
      ["/history", "history"],
      ["/sources", "sources"],
      ["/setup", "setup"],
    ]) {
      expect(workspacePageForPath(path)).toBe(page);
      expect(workspacePageForPath(`${path}/`)).toBe(page);
    }
  });

  it("does not turn unknown or nested paths into a workspace page", () => {
    expect(workspacePageForPath("/unknown/")).toBeNull();
    expect(workspacePageForPath("/history/other/")).toBeNull();
  });

  it("labels requested scopes and safely formats dates", () => {
    expect(scopeLabel("BOTH")).toBe("US + India");
    expect(scopeLabel("US")).toBe("United States");
    expect(scopeLabel("IN")).toBe("India");
    expect(formatDate("not-a-date")).toBe("not-a-date");
    expect(formatDate("2026-12-03T03:16:59.133Z")).not.toBe(
      "2026-12-03T03:16:59.133Z"
    );
  });

  it("encodes Markdown destination parentheses and newlines", () => {
    expect(safeMarkdownUrl("https://example.test/a (b)\nnext<part>")).toBe(
      "https://example.test/a%20%28b%29%0Anext%3Cpart%3E"
    );
  });

  it("returns a plain citation with unknown source dates and no invented metadata", () => {
    const citation = evidenceCitation(evidence);
    expect(citation).toContain(`Quote: ${evidence.quote}`);
    expect(citation).toContain(`Title: ${evidence.title}`);
    expect(citation).toContain(`URL: ${evidence.url}`);
    expect(citation).toContain(`Retrieved at: ${evidence.retrievedAt}`);
    expect(citation).toContain(
      "Source date: Unknown (not established by this extractor)"
    );
    expect(citation).toContain(`Content hash: ${evidence.contentHash}`);
    expect(citation).toContain(`Verification: ${evidence.verification}`);
    expect(citation).not.toContain("publication date: 2026");
  });

  it("exports complete verified evidence with safe links and non-link rejected URLs", () => {
    const markdown = answerAsMarkdown(
      answer({
        rejectedSources: [
          {
            url: "https://rejected.test/candidate (unsafe)",
            reason: "Quotation was not verified.",
          },
        ],
        warnings: ["Review the source scope."],
      })
    );

    expect(markdown).toContain(
      "Requested scope: US + India (source jurisdiction not verified)"
    );
    expect(markdown).toContain("Requested industry: Healthcare");
    expect(markdown).toContain("source classification not verified");
    expect(markdown).toContain(
      "[https://example.test/source/(exact) path](https://example.test/source/%28exact%29%20path)"
    );
    expect(markdown).toContain(evidence.quote);
    expect(markdown).toContain(evidence.retrievedAt);
    expect(markdown).toContain(
      "Source date: Unknown (not established by this extractor)"
    );
    expect(markdown).toContain("## Warnings");
    expect(markdown).toContain("## Rejected sources");
    expect(markdown).toContain("Candidate URL (not verified):");
    expect(markdown).not.toContain("](" + "https://rejected.test");
  });

  it("does not invent facts for an answer with no verified evidence", () => {
    const markdown = answerAsMarkdown(
      answer({
        status: "no-verified-answer",
        model: null,
        evidence: [],
        message: "No verified answer could be established.",
      })
    );

    expect(markdown).toContain("no-verified-answer");
    expect(markdown).toContain("No verified answer could be established.");
    expect(markdown).toContain("Model: Not returned");
    expect(markdown).not.toContain("## Verified excerpts");
    expect(markdown).not.toContain("According to");
  });

  it("filters history by query, requested scope, status, and saved IDs in input order", () => {
    const history = [
      answer({ id: "us", country: "US", question: "US payer rules" }),
      answer({
        id: "india",
        country: "IN",
        status: "no-verified-answer",
        question: "India regulator guidance",
        evidence: [],
      }),
      answer({
        id: "both",
        country: "BOTH",
        question: "Hospital workflow",
        evidence: [{ ...evidence, title: "Hospital domain source" }],
      }),
    ];

    expect(
      filterHistory(history, {
        query: "hospital domain",
        scope: "ALL",
        status: "ALL",
        savedOnly: false,
        savedIds: [],
      }).map(item => item.id)
    ).toEqual(["both"]);
    expect(
      filterHistory(history, {
        query: "",
        scope: "IN",
        status: "no-verified-answer",
        savedOnly: false,
        savedIds: [],
      }).map(item => item.id)
    ).toEqual(["india"]);
    expect(
      filterHistory(history, {
        query: "",
        scope: "ALL",
        status: "ALL",
        savedOnly: true,
        savedIds: ["both", "us"],
      }).map(item => item.id)
    ).toEqual(["us", "both"]);
  });

  it("filters requested industries while treating older answers as healthcare", () => {
    const history = [
      answer({ id: "legacy" }),
      answer({ id: "finance", industry: "finance" }),
    ];
    expect(researchAnswerForExport(history[0])).toEqual({
      ...history[0],
      industry: "healthcare",
    });
    expect(history[0].industry).toBeUndefined();
    expect(researchAnswerForExport(history[1])).toEqual(history[1]);
    const filters = {
      query: "",
      scope: "ALL" as const,
      status: "ALL" as const,
      savedOnly: false,
      savedIds: [],
    };
    expect(
      filterHistory(history, { ...filters, industry: "healthcare" }).map(
        record => record.id
      )
    ).toEqual(["legacy"]);
    expect(
      filterHistory(history, { ...filters, industry: "finance" }).map(
        record => record.id
      )
    ).toEqual(["finance"]);
    expect(answerAsMarkdown(history[1])).toContain(
      "Requested industry: Finance"
    );
  });

  it("toggles comparison without duplicates and never replaces a full selection", () => {
    expect(toggleCompare([], "a")).toEqual(["a"]);
    expect(toggleCompare(["a"], "a")).toEqual([]);
    expect(toggleCompare(["a"], "b")).toEqual(["a", "b"]);
    expect(toggleCompare(["a", "b"], "c")).toEqual(["a", "b"]);
    expect(toggleCompare(["a", "a"], "b")).toEqual(["a", "b"]);
  });

  it("prepends retained answers, deduplicates by ID, and caps history at twelve", () => {
    const history = Array.from({ length: 12 }, (_, index) =>
      answer({ id: `answer-${index}`, question: `Question ${index}` })
    );
    const retained = retainAnswer(
      history,
      answer({ id: "answer-5", question: "Updated" })
    );

    expect(retained).toHaveLength(12);
    expect(retained[0].id).toBe("answer-5");
    expect(retained[0].question).toBe("Updated");
    expect(retained.filter(item => item.id === "answer-5")).toHaveLength(1);
  });

  it("creates readable sanitized filenames bounded to eighty characters", () => {
    const fileName = exportFileName(
      answer({
        question:
          "../../A very long question with unsafe / punctuation? and spaces ".repeat(
            3
          ),
        id: "answer/id:with?unsafe",
      }),
      "md"
    );

    expect(fileName).toHaveLength(80);
    expect(fileName.endsWith(".md")).toBe(true);
    expect(fileName).toMatch(/^[a-z0-9-]+\.md$/);
    expect(fileName).not.toContain("/");
    expect(fileName).not.toContain(" ");
    expect(fileName).toContain("answer-id");
    expect(exportFileName(answer(), "json").endsWith(".json")).toBe(true);
  });
});
