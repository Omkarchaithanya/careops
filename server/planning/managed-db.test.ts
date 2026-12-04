import { isDeepStrictEqual } from "node:util";
import { and, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { planningWorkspaces, users } from "../../drizzle/schema";
import { closeDatabase, getDb } from "../db";
import {
  commandPlanning,
  getPlanning,
  PlanningRevisionConflictError,
} from "./store";
import type { WorkItem } from "../../shared/planning";

const enabled = process.env.CAREOPS_MANAGED_DB_TEST === "1";
const TEST_FAILURE = "Managed planning integration test failed.";

type PlanningAggregate = { revision: number; items: WorkItem[] };
type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;

function fail(): never {
  throw new Error(TEST_FAILURE);
}

function storedItems(value: unknown): WorkItem[] | null {
  let decoded = value;
  if (typeof decoded === "string") {
    try {
      decoded = JSON.parse(decoded);
    } catch {
      return null;
    }
  }
  return Array.isArray(decoded) ? (decoded as WorkItem[]) : null;
}

function sameAggregate(
  left: PlanningAggregate,
  right: PlanningAggregate
): boolean {
  return isDeepStrictEqual(left, right);
}

function affectedRows(result: unknown): number {
  const header = Array.isArray(result) ? result[0] : result;
  return Number(
    (header as { affectedRows?: number } | null)?.affectedRows ?? 0
  );
}

async function removeOnlyKnownAggregate(
  db: Db,
  userId: number,
  expected: PlanningAggregate
): Promise<number> {
  return db.transaction(async (tx: any) => {
    const rows = await tx
      .select()
      .from(planningWorkspaces)
      .where(eq(planningWorkspaces.userId, userId))
      .limit(1)
      .for("update");
    const row = rows[0] as typeof planningWorkspaces.$inferSelect | undefined;
    const items = row ? storedItems(row.items) : null;
    if (
      !row ||
      row.revision !== expected.revision ||
      !items ||
      items.length !== 1 ||
      items[0]?.id !== expected.items[0]?.id ||
      !isDeepStrictEqual(items, expected.items)
    ) {
      fail();
    }

    const result = await tx
      .delete(planningWorkspaces)
      .where(
        and(
          eq(planningWorkspaces.userId, userId),
          eq(planningWorkspaces.revision, expected.revision)
        )
      );
    const removed = affectedRows(result);
    if (removed !== 1) fail();
    return removed;
  });
}

describe("managed planning test safety helpers", () => {
  it("accepts JSON object key reordering but not changed planning content", () => {
    const left = { revision: 1, items: [] };
    expect(sameAggregate(left, { items: [], revision: 1 })).toBe(true);
    expect(
      isDeepStrictEqual(
        [{ id: "check", label: "Same" }],
        [{ label: "Same", id: "check" }]
      )
    ).toBe(true);
    expect(sameAggregate(left, { revision: 2, items: [] })).toBe(false);
  });

  it("reads mysql2 tuple and direct-header deletion counts without accepting absent counts", () => {
    expect(affectedRows([{ affectedRows: 1 }, undefined])).toBe(1);
    expect(affectedRows({ affectedRows: 1 })).toBe(1);
    expect(affectedRows(undefined)).toBe(0);
    expect(affectedRows([{}, undefined])).toBe(0);
  });
});

describe.skipIf(!enabled)("managed MySQL planning integration", () => {
  it("uses one existing ordinary user and cleans up only its known test aggregate", async () => {
    let db: Db | null = null;
    let created: PlanningAggregate | null = null;
    let ownerId: number | null = null;
    let cleanupRows = 0;

    try {
      db = await getDb();
      if (!db) fail();

      const existingUsers = await db
        .select({ id: users.id, openId: users.openId })
        .from(users);
      const ordinaryUsers = existingUsers.filter(
        user => user.id > 0 && !user.openId.startsWith("cron_")
      );
      if (ordinaryUsers.length !== 1) fail();
      ownerId = ordinaryUsers[0].id;

      const initialRows = await db
        .select({ userId: planningWorkspaces.userId })
        .from(planningWorkspaces)
        .where(eq(planningWorkspaces.userId, ownerId));
      if (initialRows.length !== 0) fail();

      const workspaceRows = await db
        .select({ userId: planningWorkspaces.userId })
        .from(planningWorkspaces);
      const occupiedScopes = new Set(workspaceRows.map(row => row.userId));
      const secondRealOwner = existingUsers.find(
        user =>
          user.id > 0 &&
          !user.openId.startsWith("cron_") &&
          user.id !== ownerId &&
          !occupiedScopes.has(user.id)
      );
      let secondScope = secondRealOwner?.id;
      if (secondScope === undefined) {
        secondScope =
          Math.max(
            ownerId,
            ...existingUsers.map(user => user.id),
            ...workspaceRows.map(row => row.userId)
          ) + 1;
        while (occupiedScopes.has(secondScope)) secondScope += 1;
      }

      const createdResult = await commandPlanning(ownerId, 0, {
        type: "create",
        input: {
          title: "Managed planning integration test item",
          industry: "healthcare",
          market: "US",
          service: "Integration test planning",
          ownerLabel: "Managed test scope",
          priority: "normal",
          dueAt: null,
          notes: "Test-only aggregate; removed after guarded verification.",
          checkLabels: ["Verify managed planning write"],
        },
      });
      created = createdResult;

      const reread = await getPlanning(ownerId);
      if (!sameAggregate(reread, created)) fail();

      let staleRejected = false;
      try {
        await commandPlanning(ownerId, 0, {
          type: "create",
          input: {
            title: "Stale revision must not create this item",
            industry: "healthcare",
            market: "US",
            service: "Stale revision check",
            ownerLabel: "Managed test scope",
            priority: "normal",
            dueAt: null,
            notes: "This command must be rejected before any write.",
            checkLabels: ["Reject stale revision"],
          },
        });
      } catch (error) {
        if (!(error instanceof PlanningRevisionConflictError)) fail();
        staleRejected = true;
      }
      if (!staleRejected) fail();

      const afterStale = await getPlanning(ownerId);
      if (!sameAggregate(afterStale, created)) fail();

      const otherScope = await getPlanning(secondScope);
      if (otherScope.revision !== 0 || otherScope.items.length !== 0) fail();

      cleanupRows = await removeOnlyKnownAggregate(db, ownerId, created);
      const finalRows = await db
        .select({ userId: planningWorkspaces.userId })
        .from(planningWorkspaces)
        .where(eq(planningWorkspaces.userId, ownerId));
      const finalRead = await getPlanning(ownerId);
      if (
        cleanupRows !== 1 ||
        finalRows.length !== 0 ||
        finalRead.revision !== 0 ||
        finalRead.items.length !== 0
      ) {
        fail();
      }

      const isolationEvidence = secondRealOwner
        ? "second-owner-scope-empty"
        : "scope-only-isolation; limitation=no-second-unused-real-user";
      console.log(
        `PASS managed planning: ordinaryUsers=1 initialPlanningRows=0 createdItems=1 ` +
          `createdRevision=${created.revision} staleRejected=1 storedResultUnchanged=1 ` +
          `cleanupRows=${cleanupRows} finalPlanningRows=0 ${isolationEvidence}`
      );
    } catch {
      throw new Error(TEST_FAILURE);
    } finally {
      try {
        if (created && ownerId !== null && cleanupRows === 0) {
          try {
            cleanupRows = await removeOnlyKnownAggregate(db!, ownerId, created);
          } catch {
            throw new Error(TEST_FAILURE);
          }
        }
      } finally {
        try {
          await closeDatabase();
        } catch {
          throw new Error(TEST_FAILURE);
        }
      }
    }
  }, 90_000);
});
