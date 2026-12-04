import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { INDUSTRY_IDS } from "@shared/industries";
import { hasObviousAccountIdentifier } from "@shared/input-boundaries";
import { publicProcedure, router } from "../_core/trpc";
import {
  requireBrowserMutation,
  requireSpendPermission,
} from "../_core/browserGuard";
import { saveResearchReceipt } from "../planning/store";
import { answerResearch } from "./service";
import {
  releaseResearch,
  reserveResearch,
  ResearchLimitError,
  ResearchUnavailableError,
} from "./budget";
import {
  ResearchProviderError,
  ResearchSourceBlockedError,
  SAFE_RESEARCH_MESSAGES,
} from "./errors";
import { validatePublicUrl } from "./source";

function mapResearchFailure(error: unknown): TRPCError {
  if (error instanceof ResearchLimitError) {
    const message = SAFE_RESEARCH_MESSAGES.limits[error.kind];
    return new TRPCError({ code: "TOO_MANY_REQUESTS", message });
  }
  if (error instanceof ResearchSourceBlockedError)
    return new TRPCError({
      code: "BAD_REQUEST",
      message: SAFE_RESEARCH_MESSAGES.source,
    });
  if (error instanceof ResearchProviderError)
    return new TRPCError({
      code: "SERVICE_UNAVAILABLE",
      message: SAFE_RESEARCH_MESSAGES.provider,
    });
  if (error instanceof ResearchUnavailableError) {
    return new TRPCError({
      code: "SERVICE_UNAVAILABLE",
      message:
        error.kind === "accounting"
          ? SAFE_RESEARCH_MESSAGES.accounting
          : SAFE_RESEARCH_MESSAGES.provider,
    });
  }
  return new TRPCError({
    code: "SERVICE_UNAVAILABLE",
    message: SAFE_RESEARCH_MESSAGES.fallback,
  });
}

export const researchInputSchema = z
  .object({
    question: z
      .string()
      .trim()
      .min(10)
      .max(600)
      .superRefine((value, ctx) => {
        if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(value))
          ctx.addIssue({
            code: "custom",
            message: "Control characters are not allowed",
          });
        if (/https?:\/\/|file:\/\/|data:/i.test(value))
          ctx.addIssue({
            code: "custom",
            message: "Put public URLs in the separate source URL fields",
          });
        if (
          hasObviousAccountIdentifier(value) ||
          /\b(?:patient\s*(?:name|id|number)|medical\s*record\s*(?:number|id)|mrn\s*[:=#]|ssn\s*[:=#]|dob\s*[:=]|aadhaar\s*[:=#]|abha\s*(?:id|number)\s*[:=#])|\b\d{3}-\d{2}-\d{4}\b|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(
            value
          )
        )
          ctx.addIssue({
            code: "custom",
            message:
              "Only public business research is allowed; remove personal, patient, customer or account identifiers",
          });
      }),
    country: z.enum(["BOTH", "US", "IN"]),
    industry: z.enum(INDUSTRY_IDS).default("healthcare"),
    sourceUrls: z
      .array(
        z
          .string()
          .trim()
          .max(2048)
          .superRefine((value, ctx) => {
            try {
              validatePublicUrl(value);
            } catch {
              ctx.addIssue({
                code: "custom",
                message: SAFE_RESEARCH_MESSAGES.source,
              });
            }
          })
      )
      .max(2)
      .default([]),
  })
  .strict();

export const researchRouter = router({
  answer: publicProcedure
    .input(researchInputSchema)
    .mutation(async ({ ctx, input }) => {
      requireBrowserMutation(ctx);
      if (input.sourceUrls.length === 0) requireSpendPermission(ctx);
      let lease: Awaited<ReturnType<typeof reserveResearch>> | undefined;
      try {
        lease = await reserveResearch(
          `manus-user:${ctx.user!.id}:${ctx.user!.openId}`
        );
        const answer = await answerResearch(input);
        if (answer.status === "verified-excerpts" && answer.evidence.length > 0)
          await saveResearchReceipt(ctx.user!.id, answer);
        return answer;
      } catch (error) {
        throw mapResearchFailure(error);
      } finally {
        if (lease) await releaseResearch(lease);
      }
    }),
});
