import { randomUUID } from "node:crypto";
import type {
  ResearchAnswer,
  ResearchInput,
  VerifiedEvidence,
} from "@shared/research";
import { invokeLLM } from "../_core/llm";
import {
  parseCandidates,
  PROMPT_VERSION,
  RESEARCH_MODEL,
  searchMessages,
  type Candidate,
} from "./prompt";
import {
  directPassage,
  retrieveSource,
  validatePublicUrl,
  verifyQuotation,
  type SourcePage,
} from "./source";
import { ResearchProviderError, ResearchSourceBlockedError } from "./errors";

import { ensureSearchCapability } from "./readiness";

export async function searchCandidates(
  input: ResearchInput
): Promise<{ candidates: Candidate[]; model: string | null }> {
  await ensureSearchCapability();
  try {
    const result = await invokeLLM({
      model: RESEARCH_MODEL,
      reasoning: { effort: "low" },
      tools: [{ type: "web_search" }],
      messages: searchMessages(input),
      max_completion_tokens: 900,
      maxRetries: 0,
      timeoutMs: 70_000,
    });
    if ((result as unknown as { error?: unknown }).error)
      throw new Error("Search provider error");
    return {
      candidates: parseCandidates(result.choices?.[0]?.message?.content),
      model:
        typeof result.model === "string" && result.model ? result.model : null,
    };
  } catch {
    throw new ResearchProviderError();
  }
}

const SAFE_SOURCE_REASONS = new Set([
  "Source URL is too long",
  "Invalid source URL",
  "Only public HTTPS pages without credentials are supported",
  "Nonpublic and placeholder source domains are not allowed",
  "Private or reserved source addresses are not allowed",
  "This source format is not supported; public HTML or plain text is required",
  "Source page is too complex to safely extract",
  "Readable source text is unavailable",
  "Source retrieval timed out",
  "Source DNS lookup timed out",
  "Source DNS resolves to a private or reserved address",
  "Source website did not permit retrieval",
  "Unsupported source format; PDF/protected sources cannot be verified",
  "Compressed source response is unsupported",
  "Source page exceeds the safe size limit",
  "Source response could not be read",
  "Source redirect limit exceeded",
  "Source connection failed",
  "Source could not be verified",
]);

function safeSourceRejectionReason(error: unknown): string {
  if (error instanceof Error && SAFE_SOURCE_REASONS.has(error.message))
    return error.message;
  return "Source could not be verified";
}

export function evidenceWarnings(evidence: VerifiedEvidence[]): string[] {
  const warnings = [
    "Source verification confirms where the text came from, not that the publisher is correct or that a rule applies to your case. Review source dates and scope.",
    "Country is your requested research scope, not an independently verified jurisdiction for each source. A both-market request does not establish evidence coverage for both markets; never apply a US rule to India or vice versa without checking applicability.",
    "Industry is your requested research scope, not an independently verified classification of each source.",
  ];
  if (evidence.some(item => !item.sourceDate))
    warnings.push(
      "A publication date could not be established for one or more sources; retrieval time is not a publication date."
    );
  const values = evidence
    .map(item =>
      [...new Set(item.quote.match(/\b\d+(?:[.,]\d+)?\b/g) ?? [])]
        .sort()
        .join(",")
    )
    .filter(Boolean);
  if (values.length > 1 && new Set(values).size > 1)
    warnings.push(
      "Retrieved passages contain different numeric values. They may reflect different dates or scopes; the system has not reconciled them or selected a definitive value."
    );
  return warnings;
}

export async function assembleEvidence(
  input: ResearchInput,
  candidates: Candidate[],
  mode: ResearchAnswer["mode"],
  model: string | null,
  retrieve: (url: string) => Promise<SourcePage> = retrieveSource
): Promise<ResearchAnswer> {
  const searchedAt = new Date().toISOString();
  const result: ResearchAnswer = {
    id: randomUUID(),
    question: input.question,
    country: input.country,
    industry: input.industry ?? "healthcare",
    status: "no-verified-answer",
    mode,
    searchedAt,
    completedAt: searchedAt,
    model,
    promptVersion: PROMPT_VERSION,
    evidence: [],
    rejectedSources: [],
    warnings: [],
    message:
      "No verified answer could be established from accessible live sources. Nothing was filled in.",
  };
  const unique = [
    ...new Map(
      candidates.map(candidate => [candidate.url, candidate])
    ).values(),
  ].slice(0, 4);
  let sourceFailures = 0;
  // Two bounded retrievals at a time; no tool output is trusted as evidence.
  for (let index = 0; index < unique.length; index += 2) {
    const entries = await Promise.all(
      unique.slice(index, index + 2).map(async (candidate, offset) => {
        try {
          validatePublicUrl(candidate.url);
          const page = await retrieve(candidate.url);
          const id = `source-${index + offset + 1}`;
          const evidence =
            mode === "direct-source"
              ? directPassage(page, input.question, id)
              : verifyQuotation(page, candidate.quote, id);
          if (!evidence)
            return {
              rejected: {
                url: candidate.url,
                reason:
                  mode === "direct-source"
                    ? "No clearly matching passage was found in this source for the question."
                    : "The proposed quotation was not found exactly in the freshly retrieved source.",
              },
            };
          return { evidence };
        } catch (error) {
          sourceFailures += 1;
          return {
            rejected: {
              url: candidate.url,
              reason: safeSourceRejectionReason(error),
            },
          };
        }
      })
    );
    for (const entry of entries) {
      if (
        entry.evidence &&
        !result.evidence.some(
          item =>
            item.url === entry.evidence!.url &&
            item.quote === entry.evidence!.quote
        )
      )
        result.evidence.push(entry.evidence);
      if (entry.rejected) result.rejectedSources.push(entry.rejected);
    }
  }
  // A direct request with no usable source is different from a provider outage.
  // Keep partial verified evidence and ordinary no-match results unchanged.
  if (mode === "direct-source" && !result.evidence.length && sourceFailures > 0)
    throw new ResearchSourceBlockedError("access");
  result.warnings = evidenceWarnings(result.evidence);
  if (result.rejectedSources.length)
    result.warnings.push(
      "Some candidate sources could not be verified and were excluded. This answer is incomplete."
    );
  if (mode === "direct-source")
    result.warnings.push(
      "Direct-source mode selects source text by matching question terms. It does not search the wider web or establish a complete answer."
    );
  if (result.evidence.length) {
    result.status = "verified-excerpts";
    result.message =
      "These passages were verified against live source text. They are quotations, not an AI-invented summary or a final legal/clinical decision.";
  }
  result.completedAt = new Date().toISOString();
  return result;
}

export async function answerResearch(
  input: ResearchInput
): Promise<ResearchAnswer> {
  const startedAt = new Date().toISOString();
  const direct = input.sourceUrls.length > 0;
  const search = direct
    ? {
        candidates: input.sourceUrls.map(url => ({
          url,
          title: "",
          quote: "",
        })),
        model: null,
      }
    : await searchCandidates(input);
  const result = await assembleEvidence(
    input,
    search.candidates,
    direct ? "direct-source" : "live-search",
    search.model
  );
  result.searchedAt = startedAt;
  return result;
}
