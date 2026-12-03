import { createHash, randomUUID } from "node:crypto";
import { and, desc, eq, or } from "drizzle-orm";
import type { Actor, AuditEvent, CareSnapshot, Membership, Tenant, TenantState, WorkItem } from "@shared/careops";
import type { User as DbUser } from "../../drizzle/schema";
import { careopsAuditEvents, careopsMemberships, careopsTenantStates } from "../../drizzle/schema";
import { getDb } from "../db";
import { buildProposal, executeCommand, hashValue, nowIso } from "./engine";
import type { CareCommand, CommandResult } from "@shared/careops";

const id = (prefix: string) => `${prefix}-${randomUUID()}`;
const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const SERVICE_ERROR = "CareOps database is unavailable";

export const tenantDefs: Array<Pick<Tenant, "id" | "name" | "country" | "timezone" | "currency" | "internalSlaHours">> = [
  { id: "tenant-us-atlas", name: "Atlas Revenue Services", country: "US", timezone: "America/New_York", currency: "USD", internalSlaHours: 24 },
  { id: "tenant-us-harbor", name: "Harbor Provider Group", country: "US", timezone: "America/Chicago", currency: "USD", internalSlaHours: 36 },
  { id: "tenant-in-saffron", name: "Saffron Hospital Desk", country: "IN", timezone: "Asia/Kolkata", currency: "INR", internalSlaHours: 8 },
  { id: "tenant-in-cauvery", name: "Cauvery Care Network", country: "IN", timezone: "Asia/Kolkata", currency: "INR", internalSlaHours: 8 },
];
const scenarioNames = ["routine", "denied", "partial-paid", "duplicate", "ineligible", "expired-authorization", "appeal-deadline", "missing-insurer-document", "contradictory-document", "timeout", "rejected-acknowledgement", "reopened"];

function makeState(def: typeof tenantDefs[number]): TenantState {
  const created = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const tenant: Tenant = { ...def, policyVersion: `${def.id}-policy-2026-01`, seedVersion: "seed-2026-12-03-v2", calendar: { workingDays: [1, 2, 3, 4, 5], startHour: 8, endHour: 18, holidays: [] } };
  const client = { id: `${def.id}-client-01`, name: `${def.name} Synthetic Client`, country: def.country, status: "active" as const, contact: "synthetic-owner@example.invalid" };
  const members: Membership[] = [
    { id: `${def.id}-supervisor`, tenantId: def.id, tenantName: def.name, country: def.country, userId: null, name: "Synthetic Supervisor", email: "supervisor@example.invalid", role: "supervisor", skills: [def.country === "US" ? "us-ar" : "india-desk"], clientIds: [client.id] },
    { id: `${def.id}-reviewer`, tenantId: def.id, tenantName: def.name, country: def.country, userId: null, name: "Synthetic Reviewer", email: "reviewer@example.invalid", role: "reviewer", skills: [def.country === "US" ? "us-ar" : "india-desk"], clientIds: [client.id] },
    { id: `${def.id}-associate`, tenantId: def.id, tenantName: def.name, country: def.country, userId: null, name: "Synthetic Associate", email: "associate@example.invalid", role: def.country === "US" ? "us_associate" : "india_associate", skills: [def.country === "US" ? "us-ar" : "india-desk"], clientIds: [client.id] },
  ];
  const items: WorkItem[] = [];
  for (let i = 0; i < 128; i += 1) {
    const scenario = scenarioNames[i % scenarioNames.length];
    const at = new Date(created.getTime() + Math.floor(i / 18) * 24 * 60 * 60 * 1000 + (i % 18) * 3_000_000).toISOString();
    const idBase = `${def.id}-case-${String(i + 1).padStart(3, "0")}`;
    const state: WorkItem["state"] = scenario === "reopened" ? "reopened" : scenario === "missing-insurer-document" ? "blocked" : i % 5 === 0 ? "new" : i % 4 === 0 ? "pending-review" : i % 4 === 1 ? "assigned" : "triaged";
    const amountMinor = def.country === "US" ? 10000 + i * 125 : 750000 + i * 1000;
    const evidence = scenario === "contradictory-document" ? "Synthetic source amount is 10000; second source says 9000. Contradiction requires review." : scenario === "routine" || scenario === "denied" ? (def.country === "US" ? "Synthetic denial letter and current SOP. Amount reference is synthetic only; no clinical fact supplied." : "Synthetic admission note, current policy and insurer dossier source. Amount reference is synthetic only; no clinical fact supplied.") : "Synthetic administrative source. Unsupported clinical facts are null.";
    const item: WorkItem = {
      id: idBase, tenantId: def.id, jurisdiction: def.country, clientId: client.id, clientName: client.name, reference: `${def.country}-SYN-${String(i + 1).padStart(5, "0")}`, patientReference: `synthetic-patient-${String(i + 1).padStart(5, "0")}`,
      workflow: def.country === "US" ? "us_denial_ar" : "india_preauth", title: `${scenario.replaceAll("-", " ")} ${def.country === "US" ? "denial appeal" : "hospital preauthorization"}`, payer: def.country === "US" ? "Synthetic National Payer" : "Synthetic TPA Desk", amountMinor, currency: def.currency, state, claimState: def.country === "US" ? "validation" : "dossier", priority: i % 11 === 0 ? "urgent" : i % 5 === 0 ? "high" : "normal", skill: def.country === "US" ? "us-ar" : "india-desk", ownerId: state === "assigned" ? members[2].id : null, ownerName: state === "assigned" ? members[2].name : null,
      receivedAt: at, dueAt: new Date(new Date(at).getTime() + def.internalSlaHours * 3_600_000).toISOString(), internalDueAt: new Date(new Date(at).getTime() + def.internalSlaHours * 3_600_000).toISOString(), regulatoryDueAt: def.country === "IN" ? new Date(new Date(at).getTime() + (scenario === "missing-insurer-document" ? 3 : 1) * 3_600_000).toISOString() : null, regulatoryClock: def.country === "IN" ? scenario === "missing-insurer-document" ? "discharge-3h" : "insurer-receipt-1h" : i % 7 === 0 ? "cms-expedited-72h-scoped" : null,
      policyVersion: tenant.policyVersion, createdAt: at, updatedAt: at, version: 1, documents: [{ id: `${idBase}-source`, title: def.country === "US" ? "Synthetic denial letter and current SOP" : "Synthetic admission and policy dossier", type: "text/plain", version: 1, checksum: hashValue(evidence), content: evidence, source: "seed", uploadedBy: "synthetic-seed", createdAt: at, storageKey: null, expiresAt: scenario === "expired-authorization" ? new Date(Date.now() - 86_400_000).toISOString() : null, retentionDays: 365 }], missingDocuments: scenario === "missing-insurer-document" || scenario === "ineligible" ? ["synthetic-required-document"] : [], denials: def.country === "US" ? [{ id: `${idBase}-denial-event`, reason: scenario === "denied" ? "synthetic-denial" : "documentation-review", code: scenario === "ineligible" ? "SYN-INELIGIBLE" : null, createdAt: at, sourceDocumentId: `${idBase}-source` }] : [], queries: scenario === "missing-insurer-document" ? [{ id: `${idBase}-query`, text: "Synthetic insurer query requests a missing document.", version: 1, state: "waiting-document", receivedAt: at, dueAt: new Date(new Date(at).getTime() + 3_600_000).toISOString(), missingDocuments: ["synthetic-required-document"], ownerId: members[2].id }] : [], draft: null, approval: null, proposal: null, externalActions: [], ledger: [{ id: `${idBase}-charge`, type: "charge", amountMinor, currency: def.currency, reason: "Initial synthetic charge", actorId: "synthetic-seed", createdAt: at, reversesId: null }], notes: [], qaReviews: [], abha: null, consent: null, externalDecision: scenario === "expired-authorization" ? { status: "approved", source: "synthetic-insurer", receivedAt: at, expiresAt: new Date(Date.now() - 86_400_000).toISOString(), reference: `${idBase}-external` } : null, dischargeRequestedAt: def.country === "IN" && i % 6 === 0 ? at : null, reconciliationState: null, history: [{ id: `${idBase}-created`, at, actor: "synthetic-seed", action: "seed", reason: "synthetic fixture", from: null, to: state }],
    };
    if (state === "pending-review") {
      item.draft = { text: `Administrative draft for ${idBase}; cite only supplied evidence.`, hash: hashValue(`Administrative draft for ${idBase}; cite only supplied evidence.`), authorId: "synthetic-seed", createdAt: at, promptVersion: "seed-v2", modelVersion: "deterministic-stub" };
      item.proposal = buildProposal(item, tenant, { id: "synthetic-seed", userId: 0, name: "Synthetic Seed", tenantId: def.id, role: "supervisor", skills: [], clientIds: [client.id] });
    }
    items.push(item);
  }
  return { tenant, revision: 0, items, clients: [client], policies: [{ id: `${def.id}-policy`, title: "Synthetic operations policy", version: tenant.policyVersion, country: def.country, content: "Synthetic policy. Evidence and human review required.", status: "published", authorId: "synthetic-seed", publishedBy: "synthetic-seed", createdAt: created.toISOString() }], members, incidents: [], jobs: items.slice(0, 12).map((item, index) => ({ id: `${def.id}-job-${index + 1}`, tenantId: def.id, itemId: item.id, type: "sla-evaluation", status: "pending", attempts: 0, dueAt: item.internalDueAt, lastError: null, idempotencyKey: `${def.id}-job-${index + 1}` })), idempotency: {}, reportDefinitions: [{ id: `${def.id}-queue-report`, name: "Queue summary", fields: ["reference", "state", "priority", "updatedAt"] }] };
}

async function requireDb() {
  const db = await getDb();
  if (!db) throw new Error(SERVICE_ERROR);
  return db;
}
async function readState(tx: any, tenantId: string, lock = false): Promise<TenantState> {
  let q = tx.select().from(careopsTenantStates).where(eq(careopsTenantStates.tenantId, tenantId)).limit(1);
  if (lock) q = q.for("update");
  const rows = await q;
  if (!rows[0]?.state) throw new Error("Not authorized");
  return copy(rows[0].state as TenantState);
}
function rowMembership(row: any, state: TenantState): Membership {
  const clientIds = Array.isArray(row.clientIds) ? row.clientIds.filter((x: unknown): x is string => typeof x === "string") : [];
  const skills = Array.isArray(row.skills) ? row.skills.filter((x: unknown): x is string => typeof x === "string") : [];
  return { id: row.id, tenantId: state.tenant.id, tenantName: state.tenant.name, country: state.tenant.country, userId: row.userId ?? null, name: row.email, email: row.email, role: row.role, skills, clientIds };
}
async function membershipFor(tx: any, user: DbUser, state: TenantState): Promise<{ actor: Actor; membership: Membership }> {
  const email = user.email?.trim().toLowerCase();
  const predicates = [eq(careopsMemberships.userId, user.id), ...(email ? [eq(careopsMemberships.email, email)] : [])];
  const rows = await tx.select().from(careopsMemberships).where(and(eq(careopsMemberships.tenantId, state.tenant.id), eq(careopsMemberships.status, "active"), or(...predicates))).limit(1);
  const inviteRows = rows.length ? rows : email ? await tx.select().from(careopsMemberships).where(and(eq(careopsMemberships.tenantId, state.tenant.id), eq(careopsMemberships.status, "invited"), eq(careopsMemberships.email, email))).limit(1) : [];
  const row = inviteRows[0];
  if (!row) throw new Error("Not authorized");
  if (row.status === "invited") await tx.update(careopsMemberships).set({ userId: user.id, status: "active" }).where(eq(careopsMemberships.id, row.id));
  const membership = rowMembership({ ...row, userId: user.id, status: "active" }, state);
  const actor: Actor = { id: `user:${user.id}:${state.tenant.id}`, userId: user.id, name: user.name ?? user.email ?? `User ${user.id}`, tenantId: state.tenant.id, role: membership.role, skills: membership.skills, clientIds: membership.clientIds };
  return { actor, membership };
}
async function authorizeTx(tx: any, user: DbUser, tenantId: string, lock = false) {
  const state = await readState(tx, tenantId, lock);
  const auth = await membershipFor(tx, user, state);
  return { state, ...auth };
}
async function ensureSeed(def: typeof tenantDefs[number]) {
  const db = await requireDb();
  await db.transaction(async (tx: any) => {
    const found = await tx.select({ tenantId: careopsTenantStates.tenantId }).from(careopsTenantStates).where(eq(careopsTenantStates.tenantId, def.id)).limit(1);
    if (!found[0]) await tx.insert(careopsTenantStates).values({ tenantId: def.id, revision: 0, state: makeState(def), updatedAt: new Date() });
  });
}
export async function ensureSeeded(): Promise<never> { throw new Error("Synthetic seeding is disabled in live-source mode"); }
export const tenantIds = () => tenantDefs.map(def => def.id);

export async function membershipsFor(user: DbUser): Promise<Membership[]> {
  const db = await requireDb();
  return db.transaction(async (tx: any) => {
    const email = user.email?.trim().toLowerCase();
    const predicates = [eq(careopsMemberships.userId, user.id), ...(email ? [eq(careopsMemberships.email, email)] : [])];
    const rows = await tx.select().from(careopsMemberships).where(or(...predicates));
    const result: Membership[] = [];
    for (const def of tenantDefs) {
      const state = await readState(tx, def.id);
      const row = rows.find((candidate: any) => candidate.tenantId === def.id && candidate.status !== "revoked");
      if (row) result.push(rowMembership(row, state));
    }
    return result;
  });
}
export async function authorize(user: DbUser, tenantId: string): Promise<Actor> {
  const db = await requireDb();
  return db.transaction(async (tx: any) => (await authorizeTx(tx, user, tenantId)).actor);
}

function redactItem(item: WorkItem, role: Actor["role"]): WorkItem {
  if (role === "auditor") throw new Error("Not authorized");
  if (role === "client_manager") {
    const safe = copy(item);
    safe.patientReference = "[minimized]";
    safe.documents = [];
    safe.notes = [];
    safe.ledger = [];
    safe.draft = null;
    safe.approval = null;
    safe.proposal = null;
    return safe;
  }
  return copy(item);
}
async function appendAudit(tx: any, state: TenantState, actor: string, action: string, resourceId: string | null, reason: string, value: unknown): Promise<AuditEvent> {
  const priorRows = await tx.select().from(careopsAuditEvents).where(eq(careopsAuditEvents.tenantId, state.tenant.id)).orderBy(desc(careopsAuditEvents.sequence)).limit(1);
  const previousHash = priorRows[0]?.eventHash ?? "GENESIS";
  const at = nowIso();
  const valueHash = hashValue(value);
  const eventHash = createHash("sha256").update(JSON.stringify({ previousHash, actor, action, resourceId, at, reason, valueHash })).digest("hex");
  const event: AuditEvent = { id: id("audit"), tenantId: state.tenant.id, sequence: (priorRows[0]?.sequence ?? 0) + 1, actor, action, resourceId, at, reason, previousHash, valueHash, eventHash, source: "careops-api" };
  await tx.insert(careopsAuditEvents).values({ ...event, at: new Date(at) });
  return event;
}
async function auditRows(tx: any, tenantId: string): Promise<AuditEvent[]> {
  const rows = await tx.select().from(careopsAuditEvents).where(eq(careopsAuditEvents.tenantId, tenantId)).orderBy(desc(careopsAuditEvents.sequence));
  return rows.reverse().map((row: any) => ({ ...row, at: new Date(row.at).toISOString() }));
}
async function saveState(tx: any, state: TenantState) {
  await tx.update(careopsTenantStates).set({ revision: state.revision, state, updatedAt: new Date() }).where(eq(careopsTenantStates.tenantId, state.tenant.id));
}

export async function snapshot(user: DbUser, tenantId: string): Promise<CareSnapshot> {
  const db = await requireDb();
  return db.transaction(async (tx: any) => {
    const { state, actor } = await authorizeTx(tx, user, tenantId);
    const event = await appendAudit(tx, state, actor.id, "sensitive-read", null, "Authorized snapshot read", { revision: state.revision, itemCount: state.items.length });
    const audit = await auditRows(tx, tenantId);
    const items = actor.role === "auditor" ? [] : state.items.slice(0, 250).map(item => redactItem(item, actor.role));
    return { ...state, items, audit: audit.sort((a, b) => a.sequence - b.sequence).slice(-500), role: actor.role, actorId: actor.id };
  });
}
export async function detail(user: DbUser, tenantId: string, itemId: string) {
  const db = await requireDb();
  return db.transaction(async (tx: any) => {
    const { state, actor } = await authorizeTx(tx, user, tenantId);
    if (actor.role === "auditor") throw new Error("Not authorized");
    const item = state.items.find(entry => entry.id === itemId);
    if (!item || item.tenantId !== tenantId || (actor.clientIds.length > 0 && !actor.clientIds.includes(item.clientId))) throw new Error("Not authorized");
    await appendAudit(tx, state, actor.id, "sensitive-read", item.id, "Authorized detail read", { itemId: item.id, revision: state.revision });
    return redactItem(item, actor.role);
  });
}

export async function command(user: DbUser, input: CareCommand): Promise<CommandResult> {
  const db = await requireDb();
  return db.transaction(async (tx: any) => {
    const { state, actor } = await authorizeTx(tx, user, input.tenantId, true);
    const before = copy(state);
    const key = input.idempotencyKey;
    if (key && state.idempotency[key]) {
      const fingerprint = hashValue({ ...input, idempotencyKey: undefined });
      if (state.idempotency[key].fingerprint !== fingerprint) throw new Error("Idempotency key conflict");
      return state.idempotency[key].result;
    }
    const result = executeCommand(state, actor, input);
    const newMembers = state.members.filter(member => !before.members.some(old => old.id === member.id));
    for (const member of newMembers) {
      const email = (member.email ?? member.name).trim().toLowerCase();
      await tx.insert(careopsMemberships).values({ id: member.id, tenantId: state.tenant.id, userId: null, email, role: member.role, skills: member.skills, clientIds: member.clientIds, status: "invited", createdAt: new Date(), updatedAt: new Date() });
    }
    await appendAudit(tx, state, actor.id, input.action, input.itemId ?? result.itemId ?? null, input.action === "document" ? "Evidence mutation" : "Command mutation", { action: input.action, before: hashValue(before), after: hashValue(state), timestamp: nowIso() });
    await saveState(tx, state);
    return result;
  });
}

export async function exportReport(user: DbUser, tenantId: string) {
  const db = await requireDb();
  return db.transaction(async (tx: any) => {
    const { state, actor } = await authorizeTx(tx, user, tenantId);
    if (actor.role === "auditor") throw new Error("Not authorized");
    const rows = state.items.slice(0, 250).map(item => ({ reference: item.reference, jurisdiction: item.jurisdiction, state: item.state, priority: item.priority, amountMinor: item.amountMinor, currency: item.currency, updatedAt: item.updatedAt }));
    const exportId = id("export");
    await appendAudit(tx, state, actor.id, "export", null, "Scoped operational report export", rows.map(row => ({ ...row, reference: hashValue(row.reference) })));
    const esc = (value: unknown) => `"${String(value ?? "").replaceAll('"', '""')}"`;
    const content = ["reference,jurisdiction,state,priority,amountMinor,currency,updatedAt", ...rows.map(row => [row.reference, row.jurisdiction, row.state, row.priority, row.amountMinor, row.currency, row.updatedAt].map(esc).join(","))].join("\n");
    return { filename: `careops-${tenantId}-${exportId}.csv`, content, exportId, contentType: "text/csv", expiresAt: new Date(Date.now() + 15 * 60_000).toISOString() };
  });
}

export async function processJobs(limit = 10) {
  const db = await requireDb();
  let processed = 0;
  for (const def of tenantDefs) {
    if (processed >= limit) break;
    await db.transaction(async (tx: any) => {
      const state = await readState(tx, def.id, true);
      const job = state.jobs.find(candidate => candidate.status === "pending" && new Date(candidate.dueAt) <= new Date());
      if (!job) return;
      job.status = "running";
      job.attempts += 1;
      try {
        executeCommand(state, { id: "worker", userId: 0, name: "CareOps worker", tenantId: state.tenant.id, role: "supervisor", skills: [], clientIds: state.clients.map(client => client.id) }, { tenantId: state.tenant.id, expectedRevision: state.revision, action: "evaluate-sla", data: {}, idempotencyKey: job.idempotencyKey });
        const current = state.jobs.find(candidate => candidate.id === job.id);
        if (current) current.status = "completed";
      } catch {
        const current = state.jobs.find(candidate => candidate.id === job.id);
        if (current) { current.lastError = "bounded worker failure"; current.status = current.attempts >= 3 ? "dead-letter" : "pending"; current.dueAt = new Date(Date.now() + current.attempts * 60_000).toISOString(); }
        state.revision += 1;
      }
      await appendAudit(tx, state, "worker", "evaluate-sla", job.itemId, "Durable SLA job completed or bounded-failed", { jobId: job.id, attempts: job.attempts, status: state.jobs.find(candidate => candidate.id === job.id)?.status });
      await saveState(tx, state);
      processed += 1;
    });
  }
}

export { copy };
