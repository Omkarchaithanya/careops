import type {
  ResearchAnswer,
  ResearchCountry,
  VerifiedEvidence,
} from "@shared/research";
import type { WorkspacePage } from "./workspace-types";
import { industryLabel, type IndustryId } from "@shared/industries";

const UNKNOWN_SOURCE_DATE = "Unknown (not established by this extractor)";
const MAX_EXPORT_FILE_NAME_LENGTH = 80;

type HistoryFilters = {
  query: string;
  scope: "ALL" | ResearchCountry;
  status: "ALL" | ResearchAnswer["status"];
  savedOnly: boolean;
  savedIds: string[];
  industry?: "ALL" | IndustryId;
};

export function workspacePageForPath(pathname: string): WorkspacePage | null {
  const path = pathname.replace(/\/+$/, "") || "/";
  switch (path) {
    case "/":
      return "research";
    case "/sources":
      return "sources";
    case "/history":
      return "history";
    case "/setup":
      return "setup";
    case "/industries":
      return "industries";
    case "/work":
      return "work";
    default:
      return null;
  }
}

export function scopeLabel(country: ResearchCountry): string {
  return country === "US"
    ? "United States"
    : country === "IN"
      ? "India"
      : "US + India";
}

export function formatDate(value: string): string {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      });
}

/** Encode Markdown destination characters without inventing or discarding URL data. */
export function safeMarkdownUrl(url: string): string {
  let result = "";
  for (const character of url) {
    if (
      /[\s]/u.test(character) ||
      /[\u0000-\u001f\u007f-\u009f]/u.test(character) ||
      /[()<>]/u.test(character)
    ) {
      result += encodeURIComponent(character)
        .replace(/\(/g, "%28")
        .replace(/\)/g, "%29");
    } else {
      result += character;
    }
  }
  return result;
}

export function evidenceCitation(evidence: VerifiedEvidence): string {
  return [
    `Quote: ${evidence.quote}`,
    `Title: ${evidence.title}`,
    `URL: ${evidence.url}`,
    `Retrieved at: ${evidence.retrievedAt}`,
    `Source date: ${evidence.sourceDate ?? UNKNOWN_SOURCE_DATE}`,
    `Content hash: ${evidence.contentHash}`,
    `Verification: ${evidence.verification}`,
  ].join("\n");
}

function escapeMarkdown(value: string): string {
  return value.replace(/[\\`*_[\]<>]/g, "\\$&");
}

function markdownCode(value: string): string {
  const longestRun = Math.max(
    0,
    ...(value.match(/`+/g) ?? []).map(run => run.length)
  );
  const fence = "`".repeat(longestRun + 1);
  return `${fence} ${value} ${fence}`;
}

function markdownQuote(value: string): string {
  return value
    .split(/\r?\n/)
    .map(line => `> ${escapeMarkdown(line)}`)
    .join("\n");
}

export function answerAsMarkdown(answer: ResearchAnswer): string {
  const lines = [
    `# ${escapeMarkdown(answer.question)}`,
    "",
    `- Answer ID: ${escapeMarkdown(answer.id)}`,
    `- Status: ${escapeMarkdown(answer.status)}`,
    `- Requested industry: ${escapeMarkdown(industryLabel(answer.industry))} (source classification not verified)`,
    `- Requested scope: ${escapeMarkdown(scopeLabel(answer.country))} (source jurisdiction not verified)`,
    `- Mode: ${escapeMarkdown(answer.mode)}`,
    `- Searched at: ${escapeMarkdown(answer.searchedAt)}`,
    `- Completed at: ${escapeMarkdown(answer.completedAt)}`,
    `- Model: ${escapeMarkdown(answer.model ?? "Not returned")}`,
    `- Prompt version: ${escapeMarkdown(answer.promptVersion || "Not returned")}`,
    "",
    escapeMarkdown(answer.message),
  ];

  if (answer.evidence.length) {
    lines.push("", "## Verified excerpts");
    answer.evidence.forEach((evidence, index) => {
      lines.push(
        "",
        `### ${index + 1}. ${escapeMarkdown(evidence.title)}`,
        `Source URL: [${escapeMarkdown(evidence.url)}](${safeMarkdownUrl(evidence.url)})`,
        `Domain: ${escapeMarkdown(evidence.domain)}`,
        `Retrieved at: ${escapeMarkdown(evidence.retrievedAt)}`,
        `Source date: ${escapeMarkdown(evidence.sourceDate ?? UNKNOWN_SOURCE_DATE)}`,
        `Content hash: ${escapeMarkdown(evidence.contentHash)}`,
        `Verification: ${escapeMarkdown(evidence.verification)}`,
        "",
        markdownQuote(evidence.quote),
        "",
        `Context: ${escapeMarkdown(evidence.context)}`
      );
    });
  }

  if (answer.warnings.length) {
    lines.push(
      "",
      "## Warnings",
      ...answer.warnings.map(warning => `- ${escapeMarkdown(warning)}`)
    );
  }

  if (answer.rejectedSources.length) {
    lines.push("", "## Rejected sources");
    answer.rejectedSources.forEach(source => {
      lines.push(
        "",
        `- Candidate URL (not verified): ${markdownCode(source.url)}`,
        `  Reason: ${escapeMarkdown(source.reason)}`
      );
    });
  }

  return `${lines.join("\n").trim()}\n`;
}

function answerSearchText(answer: ResearchAnswer): string {
  return [
    answer.question,
    industryLabel(answer.industry),
    ...answer.evidence.flatMap(evidence => [
      evidence.title,
      evidence.domain,
      evidence.quote,
    ]),
  ]
    .join("\n")
    .toLocaleLowerCase();
}

export function filterHistory(
  history: ResearchAnswer[],
  filters: HistoryFilters
): ResearchAnswer[] {
  const query = filters.query.trim().toLocaleLowerCase();
  const savedIds = new Set(filters.savedIds);

  return history.filter(answer => {
    const matchesQuery = !query || answerSearchText(answer).includes(query);
    const matchesScope =
      filters.scope === "ALL" || answer.country === filters.scope;
    const matchesStatus =
      filters.status === "ALL" || answer.status === filters.status;
    const matchesSaved = !filters.savedOnly || savedIds.has(answer.id);
    const matchesIndustry =
      !filters.industry ||
      filters.industry === "ALL" ||
      (answer.industry ?? "healthcare") === filters.industry;
    return (
      matchesQuery &&
      matchesScope &&
      matchesStatus &&
      matchesSaved &&
      matchesIndustry
    );
  });
}

export function toggleCompare(ids: string[], id: string): string[] {
  const current = [...new Set(ids)].slice(0, 2);
  if (current.includes(id)) return current.filter(item => item !== id);
  return current.length < 2 ? [...current, id] : current;
}

export function retainAnswer(
  history: ResearchAnswer[],
  answer: ResearchAnswer
): ResearchAnswer[] {
  return [answer, ...history.filter(item => item.id !== answer.id)].slice(
    0,
    12
  );
}

function slug(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function exportFileName(
  answer: ResearchAnswer,
  extension: "md" | "json"
): string {
  const question = slug(answer.question) || "research";
  const answerId = slug(answer.id) || "answer";
  const suffix = `.${extension}`;
  const maxStemLength = MAX_EXPORT_FILE_NAME_LENGTH - suffix.length;
  const fullStem = `${question}-${answerId}`;

  if (fullStem.length <= maxStemLength) return `${fullStem}${suffix}`;

  const questionLength = maxStemLength - answerId.length - 1;
  const stem =
    questionLength > 0
      ? `${question.slice(0, questionLength).replace(/-+$/g, "")}-${answerId}`
      : answerId.slice(0, maxStemLength).replace(/-+$/g, "");
  return `${stem || "research"}${suffix}`.slice(0, MAX_EXPORT_FILE_NAME_LENGTH);
}
