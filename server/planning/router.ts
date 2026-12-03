import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { INDUSTRY_IDS } from "@shared/industries";
import type { PlanningAction } from "@shared/planning-contract";
import { publicProcedure, router } from "../_core/trpc";
import {
  requireBrowserMutation,
  requirePrincipal,
} from "../_core/browserGuard";
import {
  commandPlanning,
  getPlanning,
  PlanningCommandError,
  PlanningRevisionConflictError,
  PlanningStorageError,
} from "./store";

const workItemInputSchema = z
  .object({
    title: z.string().trim().min(10).max(140),
    industry: z.enum(INDUSTRY_IDS),
    market: z.enum(["BOTH", "US", "IN"]),
    service: z.string().trim().min(1).max(120),
    ownerLabel: z.string().trim().max(80),
    priority: z.enum(["normal", "high", "urgent"]),
    dueAt: z.string().nullable(),
    notes: z.string().trim().max(2000),
    checkLabels: z.array(z.string().trim().min(3).max(160)).min(1).max(8),
  })
  .strict();

const patchSchema = z
  .object({
    title: z.string().trim().min(10).max(140).optional(),
    ownerLabel: z.string().trim().max(80).optional(),
    priority: z.enum(["normal", "high", "urgent"]).optional(),
    dueAt: z.string().nullable().optional(),
    notes: z.string().trim().max(2000).optional(),
  })
  .strict();

const actionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("create"), input: workItemInputSchema }),
  z.object({
    type: z.literal("update"),
    id: z.string().min(1).max(96),
    patch: patchSchema,
  }),
  z.object({
    type: z.literal("transition"),
    id: z.string().min(1).max(96),
    status: z.enum(["queued", "in-progress", "in-review", "done"]),
  }),
  z.object({
    type: z.literal("check"),
    id: z.string().min(1).max(96),
    checkId: z.string().min(1).max(96),
  }),
  z.object({
    type: z.literal("review"),
    id: z.string().min(1).max(96),
    note: z.string().trim().min(10).max(2000),
  }),
  z.object({
    type: z.literal("attach"),
    id: z.string().min(1).max(96),
    answerId: z.string().min(1).max(96),
  }),
  z.object({
    type: z.literal("import"),
    json: z.string().max(2 * 1024 * 1024),
  }),
]);

const commandInputSchema = z
  .object({
    scope: z.number().int().positive().optional(),
    revision: z.number().int().nonnegative(),
    action: actionSchema,
  })
  .strict();

function serviceUnavailable(): never {
  throw new TRPCError({
    code: "SERVICE_UNAVAILABLE",
    message: "Durable planning storage is unavailable.",
  });
}

export const planningRouter = router({
  // Scope is a cache partition, never an authorization substitute for ctx.user.
  get: publicProcedure
    .input(z.object({ scope: z.number().int().positive() }).strict().optional())
    .query(async ({ ctx, input }) => {
      const user = requirePrincipal(ctx);
      if (input && input.scope !== user.id)
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Planning scope must match the signed-in user.",
        });
      try {
        return await getPlanning(user.id);
      } catch (error) {
        if (error instanceof PlanningStorageError) serviceUnavailable();
        serviceUnavailable();
      }
    }),
  command: publicProcedure
    .input(commandInputSchema)
    .mutation(async ({ ctx, input }) => {
      requireBrowserMutation(ctx);
      const user = requirePrincipal(ctx);
      if (input.scope !== undefined && input.scope !== user.id)
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Planning scope must match the signed-in user.",
        });
      try {
        return await commandPlanning(
          user.id,
          input.revision,
          input.action as PlanningAction
        );
      } catch (error) {
        if (error instanceof PlanningRevisionConflictError) {
          throw new TRPCError({ code: "CONFLICT", message: error.message });
        }
        if (error instanceof PlanningCommandError) {
          throw new TRPCError({ code: "BAD_REQUEST", message: error.message });
        }
        if (error instanceof PlanningStorageError) serviceUnavailable();
        serviceUnavailable();
      }
    }),
});
