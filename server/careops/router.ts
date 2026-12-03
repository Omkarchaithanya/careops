import { TRPCError } from "@trpc/server";
import { z } from "zod";
import type { CareCommand } from "@shared/careops";
import { protectedProcedure as authenticatedProcedure, router } from "../_core/trpc";
import { command, detail, exportReport, membershipsFor, snapshot } from "./repository";

// Retain reference types, never execute simulations in the live-only app.
const protectedProcedure = authenticatedProcedure.use(() => {
  throw new TRPCError({ code: "FORBIDDEN", message: "Operational workflows are paused. Use public live-source research." });
});

const id = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._:-]{0,159}$/, "Invalid identifier");
const tenantInput = z.object({ tenantId: id }).strict();
const itemInput = z.object({ tenantId: id, itemId: id }).strict();
const baseCommand = z.object({ tenantId: id, expectedRevision: z.number().int().nonnegative(), action: z.string(), itemId: id.optional(), data: z.record(z.string(), z.unknown()).optional(), idempotencyKey: id.optional() }).strict();
const schemas: Record<string, z.ZodTypeAny> = {
  transition: z.object({ to: z.enum(["new", "triaged", "assigned", "in-progress", "blocked", "pending-review", "approved", "awaiting-external-response", "resolved", "reopened", "cancelled"]), reason: z.string().min(3).max(500) }).strict(),
  assign: z.object({ ownerId: id, reason: z.string().min(3).max(500) }).strict(),
  draft: z.object({ text: z.string().min(1).max(100_000) }).strict().or(z.object({}).strict()),
  "edit-draft": z.object({ text: z.string().min(1).max(100_000) }).strict(),
  "request-review": z.object({ reason: z.string().min(3).max(500).optional() }).strict(),
  approve: z.object({ reason: z.string().min(3).max(500) }).strict(),
  simulate: z.object({ scenario: z.enum(["accepted", "rejected", "timeout", "malformed", "duplicate"]) }).strict(),
  reconcile: z.object({}).strict(),
  note: z.object({ text: z.string().min(1).max(10_000) }).strict(),
  document: z.object({ title: z.string().min(1).max(200), content: z.string().min(1).max(250_000), type: z.literal("text/plain"), documentId: id.optional() }).strict(),
  query: z.object({ text: z.string().min(1).max(10_000), missingDocuments: z.array(z.string().min(1).max(160)).max(20).optional() }).strict(),
  response: z.object({ status: z.enum(["approved", "rejected", "query", "timeout"]), reference: id, expiresAt: z.string().datetime().optional() }).strict(),
  ledger: z.object({ type: z.enum(["payment", "adjustment"]), amountMinor: z.number().int().nonnegative().safe(), reason: z.string().min(3).max(500) }).strict(),
  reverse: z.object({ entryId: id, reason: z.string().min(3).max(500) }).strict(),
  qa: z.object({ score: z.number().int().min(0).max(100), verdict: z.enum(["pass", "rework", "critical"]), comment: z.string().min(1).max(1000) }).strict(),
  incident: z.object({ title: z.string().min(1).max(200), severity: z.enum(["low", "medium", "high", "critical"]), description: z.string().min(1).max(5000) }).strict(),
  client: z.object({ name: z.string().min(1).max(200), contact: z.string().min(1).max(320) }).strict(),
  policy: z.union([z.object({ operation: z.literal("draft"), title: z.string().min(1).max(200), content: z.string().min(1).max(50_000) }).strict(), z.object({ operation: z.literal("publish"), policyId: id }).strict()]),
  membership: z.object({ email: z.string().email(), role: z.enum(["tenant_admin", "client_manager", "supervisor", "us_associate", "india_associate", "reviewer", "qa", "auditor"]), skills: z.array(z.string().min(1).max(80)).max(20).optional(), clientIds: z.array(id).max(50).optional() }).strict(),
  import: z.object({ reference: id, title: z.string().min(1).max(200), payer: z.string().min(1).max(200), amountMinor: z.number().int().nonnegative().safe(), clientId: id, priority: z.enum(["urgent", "high", "normal", "low"]).optional() }).strict(),
  consent: z.object({ purpose: z.string().min(1).max(500), recordTypes: z.array(z.string().min(1).max(100)).min(1).max(20), startDate: z.string().min(8), endDate: z.string().min(8), expiresAt: z.string().datetime(), revoked: z.boolean().optional() }).strict(),
  "evaluate-sla": z.object({}).strict(),
};

function safeError(error: unknown): never {
  const message = error instanceof Error ? error.message : "CareOps request failed";
  const code = /authorized|membership|role|not found/i.test(message) ? "FORBIDDEN" : /stale|idempotency|invalid|required|unsupported|expired/i.test(message) ? "BAD_REQUEST" : "INTERNAL_SERVER_ERROR";
  throw new TRPCError({ code, message: code === "INTERNAL_SERVER_ERROR" ? "CareOps service unavailable" : (code === "FORBIDDEN" ? "Not authorized" : "Invalid CareOps request") });
}

export const careRouter = router({
  bootstrap: protectedProcedure.query(async ({ ctx }) => ({ user: { id: ctx.user.id, name: ctx.user.name ?? ctx.user.email ?? `User ${ctx.user.id}` }, memberships: await membershipsFor(ctx.user) })),
  snapshot: protectedProcedure.input(tenantInput).query(async ({ ctx, input }) => { try { return await snapshot(ctx.user, input.tenantId); } catch (error) { return safeError(error); } }),
  detail: protectedProcedure.input(itemInput).query(async ({ ctx, input }) => { try { return await detail(ctx.user, input.tenantId, input.itemId); } catch (error) { return safeError(error); } }),
  command: protectedProcedure.input(baseCommand.superRefine((value, refinement) => {
    const schema = schemas[value.action]; if (!schema) { refinement.addIssue({ code: "custom", message: "Unsupported action", path: ["action"] }); return; }
    const parsed = schema.safeParse(value.data ?? {}); if (!parsed.success) refinement.addIssue({ code: "custom", message: "Invalid action data", path: ["data"] });
    if (["transition", "assign", "draft", "edit-draft", "request-review", "approve", "simulate", "reconcile", "note", "document", "query", "response", "ledger", "reverse", "qa", "consent"].includes(value.action) && !value.itemId) refinement.addIssue({ code: "custom", message: "itemId is required", path: ["itemId"] });
  })).mutation(async ({ ctx, input }) => { try { return await command(ctx.user, input as CareCommand); } catch (error) { return safeError(error); } }),
  export: protectedProcedure.input(tenantInput).mutation(async ({ ctx, input }) => { try { return await exportReport(ctx.user, input.tenantId); } catch (error) { return safeError(error); } }),
});
