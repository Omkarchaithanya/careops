export type ResearchLimitKind = "daily" | "hourly" | "concurrent";
export type ResearchUnavailableKind = "accounting" | "provider";
export type SourceBlockedKind = "access" | "validation";

export const SAFE_RESEARCH_MESSAGES = {
  limits: {
    daily:
      "The app's daily research limit has been reached. Try after 00:00 UTC; no answer was invented.",
    hourly:
      "This signed-in user's hourly research limit has been reached. Retry next UTC hour.",
    concurrent:
      "Two research requests are already active. Please retry shortly.",
  },
  accounting:
    "Research request accounting is unavailable; live requests are paused.",
  provider:
    "Live web search is temporarily unavailable. No answer was invented. Retry later or use an accessible public source URL.",
  source:
    "The requested source could not be accessed or verified. No answer was invented. Use an accessible public HTML or plain-text source URL.",
  fallback:
    "Live-source verification is unavailable. No answer was invented. Retry or use an accessible public source URL.",
} as const;

export class ResearchLimitError extends Error {
  readonly category = "limit" as const;

  constructor(readonly kind: ResearchLimitKind) {
    super(SAFE_RESEARCH_MESSAGES.limits[kind]);
    this.name = "ResearchLimitError";
  }
}

export class ResearchUnavailableError extends Error {
  readonly category = "unavailable" as const;

  constructor(readonly kind: ResearchUnavailableKind) {
    super(SAFE_RESEARCH_MESSAGES[kind]);
    this.name = "ResearchUnavailableError";
  }
}

export class ResearchProviderError extends Error {
  readonly category = "provider" as const;

  constructor() {
    super(SAFE_RESEARCH_MESSAGES.provider);
    this.name = "ResearchProviderError";
  }
}

export class ResearchSourceBlockedError extends Error {
  readonly category = "source-blocked" as const;

  constructor(readonly kind: SourceBlockedKind = "access") {
    super(SAFE_RESEARCH_MESSAGES.source);
    this.name = "ResearchSourceBlockedError";
  }
}
