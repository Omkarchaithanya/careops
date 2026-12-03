export type ResearchCountry = "BOTH" | "US" | "IN";

export interface ResearchInput {
  question: string;
  country: ResearchCountry;
  sourceUrls: string[];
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
}
