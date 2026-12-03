import type { IndustryId } from "./industries";

export type ResearchCountry = "BOTH" | "US" | "IN";
export type SnapshotProvenance =
  | "server-verified"
  | "historical-import-unverified";

export interface ResearchInput {
  question: string;
  country: ResearchCountry;
  sourceUrls: string[];
  industry?: IndustryId;
}

export interface VerifiedEvidence {
  id: string;
  url: string;
  title: string;
  domain: string;
  quote: string;
  context: string;
  retrievedAt: string;
  contentHash: string;
  sourceDate: string | null;
  verification: "exact-source-match" | "direct-source-extract";
}

export interface SourceRejection {
  url: string;
  reason: string;
}

export interface ResearchAnswer {
  id: string;
  question: string;
  country: ResearchCountry;
  industry?: IndustryId;
  status: "verified-excerpts" | "no-verified-answer";
  mode: "live-search" | "direct-source";
  searchedAt: string;
  completedAt: string;
  model: string | null;
  promptVersion: string;
  evidence: VerifiedEvidence[];
  rejectedSources: SourceRejection[];
  warnings: string[];
  message: string;
  /** Set only when an answer is retained as a planning snapshot. */
  snapshotProvenance?: SnapshotProvenance;
}

/** Compatibility default for requested scope, never a source classification. */
export function researchAnswerForExport(
  answer: ResearchAnswer
): ResearchAnswer & { industry: IndustryId } {
  return { ...answer, industry: answer.industry ?? "healthcare" };
}
