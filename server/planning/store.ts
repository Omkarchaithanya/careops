import { asc, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import type { ResearchAnswer } from "@shared/research";
import type { PlanningAction } from "@shared/planning-contract";
import {
  assertPlanningAggregate,
  attachWorkEvidence,
  createWorkItem,
  mergePlanningImport,
  parsePlanningImport,
  recordWorkReview,
  toggleWorkCheck,
  transitionWorkItem,
  updateWorkItem,
  validatePlanningItems,
  validateResearchAnswer,
  type WorkItem,
} from "@shared/planning";
import { planningWorkspaces, researchReceipts } from "../../drizzle/schema";
import { getDb } from "../db";

export const PLANNING_STORAGE_ERROR = "Durable planning storage is unavailable.";

export class PlanningStorageError extends Error {
  constructor() {
    super(PLANNING_STORAGE_ERROR);
    this.name = "PlanningStorageError";
  }
}

export class PlanningRevisionConflictError extends Error {
  readonly actualRevision: number;
  constructor(actualRevision: number) {
    super("Planning workspace changed elsewhere; refresh before retrying.");
    this.name = "PlanningRevisionConflictError";
    this.actualRevision = actualRevision;
  }
}

export class PlanningCommandError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PlanningCommandError";
  }
}

function copy<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function asItems(value: unknown): WorkItem[] {
  let decoded = value;
  if (typeof decoded === "string") {
    try {
      decoded = JSON.parse(decoded);
    } catch {
      throw new Error("Malformed planning aggregate");
    }
  }
  return validatePlanningItems(decoded);
}

function domain<T>(work: () => T): T {
  try {
    return work();
  } catch (error) {
    throw new PlanningCommandError(
      error instanceof Error ? error.message : "Planning command was rejected."
    );
  }
}

async function lockedWorkspace(tx: any, userId: number) {
  const query = tx
    .select()
    .from(planningWorkspaces)
    .where(eq(planningWorkspaces.userId, userId))
    .limit(1)
    .for("update");
  const rows = await query;
  return rows[0] as typeof planningWorkspaces.$inferSelect | undefined;
}

function emptyAggregate() {
  return { revision: 0, items: [] as WorkItem[] };
}

export async function getPlanning(userId: number): Promise<{ revision: number; items: WorkItem[] }> {
  const db = await getDb();
  if (!db) throw new PlanningStorageError();
  try {
    const rows = await db
      .select()
      .from(planningWorkspaces)
      .where(eq(planningWorkspaces.userId, userId))
      .limit(1);
    const row = rows[0];
    if (!row) return emptyAggregate();
    return { revision: row.revision, items: copy(asItems(row.items)) };
  } catch (error) {
    if (error instanceof PlanningStorageError) throw error;
    throw new PlanningStorageError();
  }
}

export async function commandPlanning(
  userId: number,
  revision: number,
  action: PlanningAction
): Promise<{ revision: number; items: WorkItem[] }> {
  const db = await getDb();
  if (!db) throw new PlanningStorageError();
  try {
    return await db.transaction(async (tx: any) => {
      // Establish the row before locking so first mutation and concurrent first mutations
      // serialize on the same primary key without a memory fallback.
      await tx
        .insert(planningWorkspaces)
        .values({ userId, revision: 0, items: [], updatedAt: new Date() })
        .onDuplicateKeyUpdate({ set: { userId } });
      const row = await lockedWorkspace(tx, userId);
      if (!row) throw new Error("Planning aggregate could not be read.");
      if (row.revision !== revision) throw new PlanningRevisionConflictError(row.revision);
      const current = asItems(row.items);
      let next = current;
      let changed = true;
      const now = new Date().toISOString();
      switch (action.type) {
        case "create":
          next = domain(() => [...current, createWorkItem(action.input, `work-${randomUUID()}`, now)]);
          break;
        case "update":
          next = domain(() => current.map(item => item.id === action.id ? updateWorkItem(item, action.patch, now) : item));
          if (!current.some(item => item.id === action.id)) throw new PlanningCommandError("Work item was not found.");
          break;
        case "transition":
          next = domain(() => current.map(item => item.id === action.id ? transitionWorkItem(item, action.status, now) : item));
          if (!current.some(item => item.id === action.id)) throw new PlanningCommandError("Work item was not found.");
          break;
        case "check":
          next = domain(() => current.map(item => item.id === action.id ? toggleWorkCheck(item, action.checkId, now) : item));
          if (!current.some(item => item.id === action.id)) throw new PlanningCommandError("Work item was not found.");
          break;
        case "review":
          next = domain(() => current.map(item => item.id === action.id ? recordWorkReview(item, action.note, now) : item));
          if (!current.some(item => item.id === action.id)) throw new PlanningCommandError("Work item was not found.");
          break;
        case "attach": {
          const item = current.find(candidate => candidate.id === action.id);
          if (!item) throw new PlanningCommandError("Work item was not found.");
          const receiptRows = await tx
            .select()
            .from(researchReceipts)
            .where(eq(researchReceipts.id, action.answerId))
            .limit(1);
          const receipt = receiptRows[0];
          if (!receipt || receipt.userId !== userId)
            throw new PlanningCommandError("The research receipt was not found for this user.");
          const answer = copy(receipt.answer) as ResearchAnswer;
          if (answer.snapshotProvenance !== "server-verified")
            throw new PlanningCommandError("Only server-verified research receipts can be attached.");
          next = current.map(candidate => candidate.id === action.id ? domain(() => attachWorkEvidence(candidate, answer, now)) : candidate);
          break;
        }
        case "import": {
          const imported = domain(() => parsePlanningImport(action.json));
          const merged = domain(() => mergePlanningImport(current, imported));
          next = merged.items;
          changed = merged.changed;
          break;
        }
        default:
          throw new PlanningCommandError("Unsupported planning command.");
      }
      next = domain(() => assertPlanningAggregate(next));
      if (!changed) return { revision: row.revision, items: copy(next) };
      const nextRevision = row.revision + 1;
      await tx
        .update(planningWorkspaces)
        .set({ revision: nextRevision, items: next, updatedAt: new Date() })
        .where(eq(planningWorkspaces.userId, userId));
      return { revision: nextRevision, items: copy(next) };
    });
  } catch (error) {
    if (error instanceof PlanningRevisionConflictError || error instanceof PlanningCommandError) throw error;
    throw new PlanningStorageError();
  }
}

function attachedReceiptIds(items: WorkItem[]): Set<string> {
  return new Set(items.flatMap(item => item.linkedAnswers.map(answer => answer.id)));
}

export async function saveResearchReceipt(userId: number, answer: ResearchAnswer): Promise<void> {
  const db = await getDb();
  if (!db) throw new PlanningStorageError();
  try {
    const verified = validateResearchAnswer(answer);
    if (verified.status !== "verified-excerpts" || verified.evidence.length === 0)
      throw new PlanningCommandError("Only verified research answers can be retained as receipts.");
    const stored = { ...copy(verified), snapshotProvenance: "server-verified" as const };
    await db.transaction(async (tx: any) => {
      await tx
        .insert(planningWorkspaces)
        .values({ userId, revision: 0, items: [], updatedAt: new Date() })
        .onDuplicateKeyUpdate({ set: { userId } });
      const workspaceRows = await tx
        .select()
        .from(planningWorkspaces)
        .where(eq(planningWorkspaces.userId, userId))
        .limit(1)
        .for("update");
      const attached = workspaceRows[0] ? attachedReceiptIds(asItems(workspaceRows[0].items)) : new Set<string>();
      const existing = await tx
        .select()
        .from(researchReceipts)
        .where(eq(researchReceipts.userId, userId))
        .orderBy(asc(researchReceipts.createdAt))
        .for("update");
      if (existing.some((row: { id: string }) => row.id === stored.id)) return;
      let rows: Array<{ id: string }> = existing;
      while (rows.length >= 24) {
        // Full answer copies remain in the workspace aggregate, so once all
        // unattached receipts are exhausted the oldest receipt may be pruned.
        const removable = rows.find((row: { id: string }) => !attached.has(row.id)) ?? rows[0];
        if (!removable) throw new PlanningCommandError("Research receipt capacity is full.");
        await tx.delete(researchReceipts).where(eq(researchReceipts.id, removable.id));
        rows = rows.filter((row: { id: string }) => row.id !== removable.id);
      }
      await tx.insert(researchReceipts).values({ id: stored.id, userId, answer: stored, createdAt: new Date() });
    });
  } catch (error) {
    if (error instanceof PlanningCommandError) throw error;
    if (error instanceof PlanningStorageError) throw error;
    throw new PlanningStorageError();
  }
}
