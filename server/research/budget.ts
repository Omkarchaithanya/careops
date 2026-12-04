import { createHash, randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { researchBudgets } from "../../drizzle/schema";
import { getDb } from "../db";
import { ResearchLimitError, ResearchUnavailableError } from "./errors";

export { ResearchLimitError, ResearchUnavailableError } from "./errors";

export const DAILY_LIMIT = 20;
export const CALLER_HOURLY_LIMIT = 4;
export const CONCURRENT_LIMIT = 2;
const LEASE_MS = 120_000;
const ACTIVE_BUCKET = "active-concurrency";
export interface BudgetLease {
  id: string;
  bucketId: string;
}

export function bucketKeys(identity: string, now: number) {
  const at = new Date(now).toISOString();
  const hash = createHash("sha256")
    .update(`${at.slice(0, 10)}:${identity}`)
    .digest("hex")
    .slice(0, 40);
  return {
    global: `daily:${at.slice(0, 10)}`,
    caller: `caller:${at.slice(0, 13)}:${hash}`,
  };
}

export function checkBudget(
  attempts: number,
  callerAttempts: number,
  leases: Array<{ id: string; expiresAt: number }>,
  now: number
) {
  const active = leases.filter(lease => lease.expiresAt > now);
  if (attempts >= DAILY_LIMIT) throw new ResearchLimitError("daily");
  if (callerAttempts >= CALLER_HOURLY_LIMIT)
    throw new ResearchLimitError("hourly");
  if (active.length >= CONCURRENT_LIMIT)
    throw new ResearchLimitError("concurrent");
  return active;
}

export async function reserveResearch(identity: string): Promise<BudgetLease> {
  const db = await getDb();
  if (!db) throw new ResearchUnavailableError("accounting");
  const id = randomUUID();
  try {
    return await db.transaction(async tx => {
      // One shared lease row, independent of date, also covers midnight overlap.
      // The lock order is stable across all instances: leases, app/day, caller/hour.
      await tx
        .insert(researchBudgets)
        .values({ bucketId: ACTIVE_BUCKET, attempts: 0, leases: [] })
        .onDuplicateKeyUpdate({ set: { bucketId: ACTIVE_BUCKET } });
      const [leaseRow] = await tx
        .select()
        .from(researchBudgets)
        .where(eq(researchBudgets.bucketId, ACTIVE_BUCKET))
        .for("update");
      const now = Date.now();
      const keys = bucketKeys(identity, now);
      await tx
        .insert(researchBudgets)
        .values({ bucketId: keys.global, attempts: 0, leases: [] })
        .onDuplicateKeyUpdate({ set: { bucketId: keys.global } });
      const [global] = await tx
        .select()
        .from(researchBudgets)
        .where(eq(researchBudgets.bucketId, keys.global))
        .for("update");
      await tx
        .insert(researchBudgets)
        .values({ bucketId: keys.caller, attempts: 0, leases: [] })
        .onDuplicateKeyUpdate({ set: { bucketId: keys.caller } });
      const [caller] = await tx
        .select()
        .from(researchBudgets)
        .where(eq(researchBudgets.bucketId, keys.caller))
        .for("update");
      const active = checkBudget(
        global.attempts,
        caller.attempts,
        leaseRow.leases,
        now
      );
      await tx
        .update(researchBudgets)
        .set({
          leases: [...active, { id, expiresAt: now + LEASE_MS }],
          updatedAt: new Date(),
        })
        .where(eq(researchBudgets.bucketId, ACTIVE_BUCKET));
      await tx
        .update(researchBudgets)
        .set({ attempts: global.attempts + 1, updatedAt: new Date() })
        .where(eq(researchBudgets.bucketId, keys.global));
      await tx
        .update(researchBudgets)
        .set({ attempts: caller.attempts + 1, updatedAt: new Date() })
        .where(eq(researchBudgets.bucketId, keys.caller));
      return { id, bucketId: ACTIVE_BUCKET };
    });
  } catch (error) {
    if (error instanceof ResearchLimitError) throw error;
    throw new ResearchUnavailableError("accounting");
  }
}

export async function releaseResearch(lease: BudgetLease): Promise<void> {
  try {
    const db = await getDb();
    if (!db) return;
    await db.transaction(async tx => {
      const [row] = await tx
        .select()
        .from(researchBudgets)
        .where(eq(researchBudgets.bucketId, lease.bucketId))
        .for("update");
      if (row)
        await tx
          .update(researchBudgets)
          .set({
            leases: row.leases.filter(item => item.id !== lease.id),
            updatedAt: new Date(),
          })
          .where(eq(researchBudgets.bucketId, lease.bucketId));
    });
  } catch {
    console.warn(
      "Research concurrency lease release failed; expiry remains in effect"
    );
  }
}
