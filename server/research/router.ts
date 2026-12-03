import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { INDUSTRY_IDS } from "@shared/industries";
import { hasObviousAccountIdentifier } from "@shared/input-boundaries";
import { publicProcedure, router } from "../_core/trpc";
import { requireBrowserMutation, requireSpendPermission } from "../_core/browserGuard";
import { saveResearchReceipt } from "../planning/store";
import { answerResearch } from "./service";
import {
  releaseResearch,
  reserveResearch,
  ResearchLimitError,
  ResearchUnavailableError,
} from "./budget";
import { validatePublicUrl } from "./source";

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
                message: "Only actual public HTTPS source pages are supported",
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
        if (error instanceof ResearchLimitError)
          throw new TRPCError({
            code: "TOO_MANY_REQUESTS",
            message: error.message,
          });
        if (error instanceof ResearchUnavailableError)
          throw new TRPCError({
            code: "SERVICE_UNAVAILABLE",
            message: error.message,
          });
        throw new TRPCError({
          code: "SERVICE_UNAVAILABLE",
          message:
            "Live-source verification is unavailable. No answer was invented. Retry or use an accessible public source URL.",
        });
      } finally {
        if (lease) await releaseResearch(lease);
      }
    }),
});
