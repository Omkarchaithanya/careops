import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { planningWorkspaces, researchReceipts } from "../../drizzle/schema";
import type { TrpcContext } from "../_core/context";
import { issueBrowserToken } from "../_core/browserGuard";
import { planningRouter } from "./router";
import {
  commandPlanning,
  getPlanning,
  PLANNING_STORAGE_ERROR,
  PlanningCommandError,
  PlanningRevisionConflictError,
  PlanningStorageError,
  saveResearchReceipt,
} from "./store";
import type { ResearchAnswer } from "../../shared/research";
import type { WorkItem, WorkItemInput } from "../../shared/planning";

const mocks = vi.hoisted(() => ({ getDb: vi.fn() }));
vi.mock("../db", () => ({ getDb: mocks.getDb }));

type WorkspaceRow = {
  userId: number;
  revision: number;
  items: WorkItem[];
  updatedAt: Date;
};
type ReceiptRow = {
  id: string;
  userId: number;
  answer: ResearchAnswer;
  createdAt: Date;
};

type HarnessState = {
  workspaces: Map<number, WorkspaceRow>;
  receipts: ReceiptRow[];
  aggregateUpdates: number;
};

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function conditionParts(condition: unknown): {
  name?: string;
  value?: unknown;
} {
  const chunks =
    (condition as { queryChunks?: unknown[] } | undefined)?.queryChunks ?? [];
  const column = chunks.find((chunk): chunk is { name: string } =>
    Boolean(
      chunk && typeof chunk === "object" && "name" in chunk && "table" in chunk
    )
  );
  const parameter = chunks.find((chunk): chunk is { value: unknown } =>
    Boolean(
      chunk &&
        typeof chunk === "object" &&
        chunk.constructor?.name === "Param" &&
        "value" in chunk
    )
  );
  return { name: column?.name, value: parameter?.value };
}

function matches(condition: unknown, row: Record<string, unknown>): boolean {
  const { name, value } = conditionParts(condition);
  return name === undefined || row[name] === value;
}

function tableRows(
  state: HarnessState,
  table: unknown
): Array<Record<string, unknown>> {
  if (table === planningWorkspaces) return [...state.workspaces.values()];
  if (table === researchReceipts) return [...state.receipts];
  throw new Error("Unexpected table in test harness");
}

class SelectQuery implements PromiseLike<Array<Record<string, unknown>>> {
  private condition: unknown;
  private maximum: number | undefined;
  private orderColumn: string | undefined;

  constructor(
    private readonly state: HarnessState,
    private readonly table: unknown
  ) {}

  where(condition: unknown) {
    this.condition = condition;
    return this;
  }

  limit(maximum: number) {
    this.maximum = maximum;
    return this;
  }

  orderBy(order: unknown) {
    const chunks =
      (order as { queryChunks?: unknown[] } | undefined)?.queryChunks ?? [];
    const column = chunks.find((chunk): chunk is { name: string } =>
      Boolean(
        chunk &&
          typeof chunk === "object" &&
          "name" in chunk &&
          "table" in chunk
      )
    );
    this.orderColumn = column?.name;
    return this;
  }

  for(_lock: string) {
    return this;
  }

  then<TResult1 = Array<Record<string, unknown>>, TResult2 = never>(
    onfulfilled?:
      | ((
          value: Array<Record<string, unknown>>
        ) => TResult1 | PromiseLike<TResult1>)
      | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
  ): Promise<TResult1 | TResult2> {
    try {
      let rows = tableRows(this.state, this.table).filter(row =>
        matches(this.condition, row)
      );
      if (this.orderColumn) {
        rows = rows.toSorted((left, right) =>
          String(left[this.orderColumn!] ?? "").localeCompare(
            String(right[this.orderColumn!] ?? "")
          )
        );
      }
      if (this.maximum !== undefined) rows = rows.slice(0, this.maximum);
      return Promise.resolve(rows.map(row => clone(row))).then(
        onfulfilled,
        onrejected
      );
    } catch (error) {
      return Promise.reject(error).then(onfulfilled, onrejected);
    }
  }
}

class InsertQuery implements PromiseLike<void> {
  private duplicateUpdate: Record<string, unknown> | undefined;

  constructor(
    private readonly state: HarnessState,
    private readonly table: unknown,
    private readonly values: Record<string, unknown>
  ) {}

  onDuplicateKeyUpdate(options: { set: Record<string, unknown> }) {
    this.duplicateUpdate = options.set;
    return this;
  }

  then<TResult1 = void, TResult2 = never>(
    onfulfilled?: ((value: void) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
  ): Promise<TResult1 | TResult2> {
    try {
      if (this.table === planningWorkspaces) {
        const userId = this.values.userId as number;
        const existing = this.state.workspaces.get(userId);
        if (existing) {
          if (this.duplicateUpdate)
            Object.assign(existing, clone(this.duplicateUpdate));
        } else {
          this.state.workspaces.set(userId, {
            userId,
            revision: (this.values.revision as number) ?? 0,
            items: clone((this.values.items as WorkItem[]) ?? []),
            updatedAt: new Date(this.values.updatedAt as Date),
          });
        }
      } else if (this.table === researchReceipts) {
        this.state.receipts.push({
          id: this.values.id as string,
          userId: this.values.userId as number,
          answer: clone(this.values.answer as ResearchAnswer),
          createdAt: new Date(this.values.createdAt as Date),
        });
      } else {
        throw new Error("Unexpected insert table in test harness");
      }
      return Promise.resolve().then(onfulfilled, onrejected);
    } catch (error) {
      return Promise.reject(error).then(onfulfilled, onrejected);
    }
  }
}

class UpdateQuery implements PromiseLike<void> {
  private condition: unknown;

  constructor(
    private readonly state: HarnessState,
    private readonly table: unknown,
    private readonly values: Record<string, unknown>
  ) {}

  where(condition: unknown) {
    this.condition = condition;
    return this;
  }

  then<TResult1 = void, TResult2 = never>(
    onfulfilled?: ((value: void) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
  ): Promise<TResult1 | TResult2> {
    try {
      if (this.table !== planningWorkspaces)
        throw new Error("Unexpected update table in test harness");
      for (const row of this.state.workspaces.values()) {
        if (
          matches(this.condition, row as unknown as Record<string, unknown>)
        ) {
          Object.assign(row, clone(this.values));
          this.state.aggregateUpdates += 1;
        }
      }
      return Promise.resolve().then(onfulfilled, onrejected);
    } catch (error) {
      return Promise.reject(error).then(onfulfilled, onrejected);
    }
  }
}

class DeleteQuery implements PromiseLike<void> {
  private condition: unknown;

  constructor(
    private readonly state: HarnessState,
    private readonly table: unknown
  ) {}

  where(condition: unknown) {
    this.condition = condition;
    return this;
  }

  then<TResult1 = void, TResult2 = never>(
    onfulfilled?: ((value: void) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
  ): Promise<TResult1 | TResult2> {
    try {
      if (this.table !== researchReceipts)
        throw new Error("Unexpected delete table in test harness");
      this.state.receipts = this.state.receipts.filter(
        row =>
          !matches(this.condition, row as unknown as Record<string, unknown>)
      );
      return Promise.resolve().then(onfulfilled, onrejected);
    } catch (error) {
      return Promise.reject(error).then(onfulfilled, onrejected);
    }
  }
}

function makeHarness() {
  const state: HarnessState = {
    workspaces: new Map(),
    receipts: [],
    aggregateUpdates: 0,
  };
  let db: any;
  db = {
    select: () => ({ from: (table: unknown) => new SelectQuery(state, table) }),
    insert: (table: unknown) => ({
      values: (values: Record<string, unknown>) =>
        new InsertQuery(state, table, values),
    }),
    update: (table: unknown) => ({
      set: (values: Record<string, unknown>) =>
        new UpdateQuery(state, table, values),
    }),
    delete: (table: unknown) => new DeleteQuery(state, table),
    transaction: async <T>(
      callback: (tx: typeof db) => Promise<T>
    ): Promise<T> => {
      const workspaceSnapshot = new Map(
        [...state.workspaces.entries()].map(
          ([id, row]) => [id, clone(row)] as const
        )
      );
      const receiptSnapshot = clone(state.receipts);
      const updateSnapshot = state.aggregateUpdates;
      try {
        return await callback(db);
      } catch (error) {
        state.workspaces = workspaceSnapshot;
        state.receipts = receiptSnapshot;
        state.aggregateUpdates = updateSnapshot;
        throw error;
      }
    },
  };
  return { db, state };
}

const input: WorkItemInput = {
  title: "Prepare public healthcare plan",
  industry: "healthcare",
  market: "US",
  service: "Revenue-cycle process planning",
  ownerLabel: "Personal planning",
  priority: "normal",
  dueAt: null,
  notes: "Public-only planning.",
  checkLabels: ["Check public scope"],
};

function answer(id = "answer-1"): ResearchAnswer {
  return {
    id,
    question: "What does the public guidance say?",
    country: "US",
    industry: "healthcare",
    status: "verified-excerpts",
    mode: "direct-source",
    searchedAt: "2026-12-03T08:20:00.000Z",
    completedAt: "2026-12-03T08:21:00.000Z",
    model: null,
    promptVersion: "v1",
    evidence: [
      {
        id: `evidence-${id}`,
        url: "https://www.cms.gov/",
        title: "CMS public guidance",
        domain: "www.cms.gov",
        quote: "A public quotation.",
        context: "Public context.",
        retrievedAt: "2026-12-03T08:21:00.000Z",
        contentHash: "hash",
        sourceDate: null,
        verification: "exact-source-match",
      },
    ],
    rejectedSources: [],
    warnings: [],
    message: "Verified excerpts.",
  };
}

function importEnvelope(items: WorkItem[]) {
  return JSON.stringify({
    version: 1,
    kind: "careops-planning-export",
    exportedAt: "2026-12-03T08:25:31.980Z",
    notice: "Historical planning export.",
    items,
  });
}

function historicalItem(
  id: string,
  title = "Prepare historical planning record"
): WorkItem {
  return {
    id,
    title,
    industry: "healthcare",
    market: "US",
    service: "Revenue-cycle process planning",
    ownerLabel: "Personal planning",
    priority: "normal",
    status: "in-progress",
    dueAt: null,
    notes: "Public-only planning.",
    checks: [{ id: "check-1", label: "Check public scope", done: false }],
    reviewNote: "",
    linkedAnswers: [],
    createdAt: "2026-12-03T08:20:18.137Z",
    updatedAt: "2026-12-03T08:25:15.598Z",
    events: [
      { id: "event-1", at: "2026-12-03T08:20:18.137Z", message: "Created" },
    ],
  };
}

function reorder(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(reorder);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .reverse()
      .map(([key, child]) => [key, reorder(child)])
  );
}

function context(user: unknown = null, headers: Record<string, string> = {}) {
  return { user, req: { headers }, res: {} } as unknown as TrpcContext;
}

function browser(
  id = 1,
  role: "user" | "admin" = "admin",
  openId = `test-principal-${id}`
) {
  const ctx = context(
    { id, role, openId },
    {
      host: "careops.test",
      origin: "https://careops.test",
      "sec-fetch-site": "same-origin",
      "sec-fetch-mode": "cors",
      "sec-fetch-dest": "empty",
      authorization: "Bearer test-only-session",
    }
  );
  ctx.req.headers["x-careops-csrf"] = issueBrowserToken(ctx);
  return ctx;
}

let harness: ReturnType<typeof makeHarness>;

beforeEach(() => {
  harness = makeHarness();
  mocks.getDb.mockResolvedValue(harness.db);
  vi.stubEnv("MANUS_JWT_SECRET", "unit-only-secret-not-deployed");
  vi.stubEnv("MANUS_PROJECT_ID", "test-project");
  vi.stubEnv("OWNER_OPEN_ID", "");
});

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
});

describe("durable planning store", () => {
  it("persists commands and re-reads the complete snapshot with per-user isolation", async () => {
    const created = await commandPlanning(7, 0, { type: "create", input });
    expect(created.revision).toBe(1);
    expect(created.items[0].id).toMatch(/^work-[0-9a-f-]{36}$/);
    expect(Date.parse(created.items[0].createdAt)).not.toBeNaN();
    expect(created.items[0].updatedAt).toBe(created.items[0].createdAt);

    const reread = await getPlanning(7);
    expect(reread).toEqual(created);
    expect(await getPlanning(8)).toEqual({ revision: 0, items: [] });

    const attached = await saveResearchReceipt(7, answer());
    expect(attached).toBeUndefined();
    const withEvidence = await commandPlanning(7, 1, {
      type: "attach",
      id: created.items[0].id,
      answerId: "answer-1",
    });
    const secondRead = await getPlanning(7);
    expect(secondRead).toEqual(withEvidence);
    expect(secondRead.items[0].linkedAnswers[0]).toMatchObject({
      id: "answer-1",
      snapshotProvenance: "server-verified",
      evidence: [{ quote: "A public quotation.", url: "https://www.cms.gov/" }],
    });
  });

  it("refuses a foreign receipt and rolls back the workspace insert", async () => {
    await saveResearchReceipt(7, answer());
    const before = await getPlanning(8);
    await expect(
      commandPlanning(8, 0, {
        type: "create",
        input: { ...input, title: "A different public planning task" },
      })
    ).resolves.toMatchObject({ revision: 1 });
    const item = (await getPlanning(8)).items[0];

    await expect(
      commandPlanning(8, 1, {
        type: "attach",
        id: item.id,
        answerId: "answer-1",
      })
    ).rejects.toMatchObject({ name: "PlanningCommandError" });
    expect(await getPlanning(8)).toEqual(
      await commandPlanning(8, 1, {
        type: "import",
        json: importEnvelope([]),
      })
    );
    expect(before).toEqual({ revision: 0, items: [] });
  });

  it("rejects stale revisions without changing the aggregate", async () => {
    const first = await commandPlanning(7, 0, { type: "create", input });
    const before = await getPlanning(7);
    const writesBefore = harness.state.aggregateUpdates;
    await expect(
      commandPlanning(7, 0, {
        type: "update",
        id: first.items[0].id,
        patch: { notes: "This stale update must not persist." },
      })
    ).rejects.toBeInstanceOf(PlanningRevisionConflictError);
    expect(harness.state.aggregateUpdates).toBe(writesBefore);
    expect(await getPlanning(7)).toEqual(before);
  });

  it("keeps historical imports atomic, non-overwriting, and idempotent under JSON key reordering", async () => {
    const original = historicalItem("legacy-1");
    const firstImport = await commandPlanning(7, 0, {
      type: "import",
      json: importEnvelope([original]),
    });
    expect(firstImport.revision).toBe(1);

    const reordered = JSON.stringify(
      reorder(JSON.parse(importEnvelope([original])))
    );
    const idempotent = await commandPlanning(7, 1, {
      type: "import",
      json: reordered,
    });
    expect(idempotent.revision).toBe(1);
    expect(idempotent.items).toEqual(firstImport.items);

    const conflicting = importEnvelope([
      historicalItem("legacy-1", "Conflicting replacement must not overwrite"),
      historicalItem("legacy-2", "New record must not partially import"),
    ]);
    await expect(
      commandPlanning(7, 1, { type: "import", json: conflicting })
    ).rejects.toBeInstanceOf(PlanningCommandError);
    expect(await getPlanning(7)).toEqual(firstImport);
    expect((await getPlanning(7)).items.map(item => item.id)).toEqual([
      "legacy-1",
    ]);
  });

  it("retains no more than 24 receipts per user and prunes the oldest unreferenced receipt", async () => {
    for (let index = 1; index <= 25; index += 1) {
      await saveResearchReceipt(7, answer(`answer-${index}`));
    }
    expect(harness.state.receipts).toHaveLength(24);
    expect(harness.state.receipts.map(receipt => receipt.id)).not.toContain(
      "answer-1"
    );
    expect(harness.state.receipts.map(receipt => receipt.id)).toContain(
      "answer-25"
    );
    expect(harness.state.receipts.every(receipt => receipt.userId === 7)).toBe(
      true
    );
  });

  it("sanitizes database failures and never falls back to memory", async () => {
    mocks.getDb.mockResolvedValueOnce(null);
    await expect(getPlanning(7)).rejects.toMatchObject({
      name: "PlanningStorageError",
      message: PLANNING_STORAGE_ERROR,
    });

    mocks.getDb.mockResolvedValueOnce({
      transaction: async () => {
        throw new Error("private mysql password");
      },
    });
    await expect(
      commandPlanning(7, 0, { type: "create", input })
    ).rejects.toBeInstanceOf(PlanningStorageError);
    expect((await getPlanning(7)).items).toEqual([]);
  });
});

describe("planning API workflow gates", () => {
  it("rejects mismatched cache or command scopes before storage and resolves matching scope from the session", async () => {
    const caller = planningRouter.createCaller(browser(7));
    await expect(caller.get({ scope: 8 })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(
      caller.command({
        scope: 8,
        revision: 0,
        action: { type: "create", input },
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mocks.getDb).not.toHaveBeenCalled();
    await expect(caller.get({ scope: 7 })).resolves.toEqual({
      revision: 0,
      items: [],
    });
  });

  it("requires an authenticated same-origin browser before touching durable storage", async () => {
    const anonymous = planningRouter.createCaller(context());
    await expect(anonymous.get()).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    await expect(
      anonymous.command({ revision: 0, action: { type: "create", input } })
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });

    const cron = planningRouter.createCaller(
      context({ id: 9, role: "admin", openId: "cron_scheduler" })
    );
    await expect(cron.get()).rejects.toMatchObject({ code: "UNAUTHORIZED" });

    const rawSignedIn = planningRouter.createCaller(
      context(
        { id: 7, role: "admin", openId: "real-principal" },
        { "sec-fetch-site": "same-origin" }
      )
    );
    await expect(
      rawSignedIn.command({ revision: 0, action: { type: "create", input } })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mocks.getDb).not.toHaveBeenCalled();
  });

  it("enforces checklist and substantive review gates through the API", async () => {
    const caller = planningRouter.createCaller(browser());
    const created = await caller.command({
      revision: 0,
      action: { type: "create", input },
    });
    const id = created.items[0].id;

    await expect(
      caller.command({
        revision: created.revision,
        action: { type: "transition", id, status: "in-progress" },
      })
    ).resolves.toMatchObject({ revision: 2 });
    const inProgress = await caller.get();
    await expect(
      caller.command({
        revision: inProgress.revision,
        action: { type: "transition", id, status: "in-review" },
      })
    ).resolves.toMatchObject({ revision: 3 });

    const inReview = await caller.get();
    await expect(
      caller.command({
        revision: inReview.revision,
        action: { type: "review", id, note: "Too short" },
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect((await caller.get()).revision).toBe(inReview.revision);

    await expect(
      caller.command({
        revision: inReview.revision,
        action: { type: "transition", id, status: "done" },
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect((await caller.get()).revision).toBe(inReview.revision);

    const checked = await caller.command({
      revision: inReview.revision,
      action: { type: "check", id, checkId: "check-1" },
    });
    const reviewed = await caller.command({
      revision: checked.revision,
      action: {
        type: "review",
        id,
        note: "Public scope and source boundaries reviewed.",
      },
    });
    const done = await caller.command({
      revision: reviewed.revision,
      action: { type: "transition", id, status: "done" },
    });
    expect(done.items[0]).toMatchObject({
      status: "done",
      reviewNote: "Public scope and source boundaries reviewed.",
    });
  });

  it("maps storage failures to a sanitized service-unavailable response", async () => {
    mocks.getDb.mockResolvedValue(null);
    const caller = planningRouter.createCaller(browser());
    await expect(caller.get()).rejects.toMatchObject({
      code: "SERVICE_UNAVAILABLE",
      message: PLANNING_STORAGE_ERROR,
    });
    await expect(
      caller.command({ revision: 0, action: { type: "create", input } })
    ).rejects.toMatchObject({
      code: "SERVICE_UNAVAILABLE",
      message: PLANNING_STORAGE_ERROR,
    });
  });
});
