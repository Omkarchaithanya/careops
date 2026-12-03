import { createHash, randomUUID } from "node:crypto";
import type {
  Actor, CareCommand, CommandResult, Consent, Draft, EvidenceDocument, InsurerQuery, LedgerEntry,
  Proposal, TenantState, WorkItem, WorkState,
} from "@shared/careops";
import { WORK_STATES } from "@shared/careops";

export const nowIso = () => new Date().toISOString();
export const hashValue = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const id = (prefix: string) => `${prefix}-${randomUUID()}`;

const transitions: Record<WorkState, WorkState[]> = {
  new: ["triaged", "cancelled"],
  triaged: ["assigned", "blocked", "pending-review", "cancelled"],
  assigned: ["in-progress", "blocked", "cancelled"],
  "in-progress": ["pending-review", "blocked", "resolved", "cancelled", "reopened"],
  blocked: ["triaged", "assigned", "pending-review", "cancelled", "reopened"],
  "pending-review": ["approved", "blocked", "reopened", "cancelled"],
  approved: ["awaiting-external-response", "resolved", "reopened"],
  "awaiting-external-response": ["resolved", "blocked", "reopened"],
  resolved: ["reopened", "cancelled"],
  reopened: ["triaged", "assigned", "in-progress", "blocked", "cancelled"],
  cancelled: ["reopened"],
};

const roleCan = (actor: Actor, capability: "assign" | "review" | "send" | "policy" | "finance" | "admin") => {
  if (capability === "admin") return actor.role === "tenant_admin";
  if (capability === "assign") return ["tenant_admin", "supervisor", "client_manager"].includes(actor.role);
  if (capability === "review") return ["tenant_admin", "supervisor", "reviewer"].includes(actor.role);
  if (capability === "send") return actor.role === "supervisor";
  if (capability === "finance") return ["tenant_admin", "supervisor", "client_manager", "reviewer"].includes(actor.role);
  if (capability === "policy") return ["tenant_admin", "supervisor"].includes(actor.role);
  return false;
};

const requireString = (data: Record<string, unknown>, key: string) => {
  const value = data[key];
  if (typeof value !== "string" || value.trim().length === 0) throw new Error(`Invalid ${key}`);
  return value.trim();
};
const requireKnownState = (value: string): WorkState => {
  if (!WORK_STATES.includes(value as WorkState)) throw new Error("Invalid work state");
  return value as WorkState;
};
const itemFor = (state: TenantState, itemId?: string) => {
  if (!itemId) throw new Error("itemId is required");
  const item = state.items.find(entry => entry.id === itemId);
  if (!item) throw new Error("Work item not found");
  return item;
};
const invalidateApproval = (item: WorkItem) => {
  if (item.approval) item.approval.valid = false;
  if (item.state === "approved" || item.state === "awaiting-external-response") item.state = "pending-review";
};
const approvalBinding = (item: WorkItem, policyVersion: string) => hashValue({
  draft: item.draft?.hash ?? null,
  evidence: item.documents.map(doc => [doc.id, doc.version, doc.checksum]),
  policyVersion,
});
const actorMayAccessItem = (actor: Actor, item: WorkItem) =>
  actor.clientIds.length === 0 || actor.clientIds.includes(item.clientId);

function transition(state: TenantState, actor: Actor, item: WorkItem, to: WorkState, reason: string) {
  if (!transitions[item.state].includes(to)) throw new Error(`Invalid transition ${item.state} -> ${to}`);
  if (to === "approved" && !roleCan(actor, "review")) throw new Error("Reviewer role required");
  if (to === "approved" && (!item.approval?.valid || item.approval.bindingHash !== approvalBinding(item, item.policyVersion))) throw new Error("Current valid approval required");
  if (to === "awaiting-external-response" && item.state !== "approved") throw new Error("Internal approval is required before external response");
  if (to === "resolved" && item.externalActions.length === 0) throw new Error("External submission is required before resolution");
  if (reason.length < 3) throw new Error("A reason is required");
  const from = item.state;
  item.state = to;
  item.updatedAt = nowIso();
  item.version += 1;
  item.history.push({ id: id("hist"), at: item.updatedAt, actor: actor.id, action: "transition", reason, from, to });
  if (to === "approved" && item.approval && item.approval.valid) item.claimState = "approved-to-submit";
  void state;
}

function createDraft(item: WorkItem, actor: Actor, text: string, promptVersion = "ops-supervisor-1.0") {
  const draft: Draft = { text, hash: hashValue(text), authorId: actor.id, createdAt: nowIso(), promptVersion, modelVersion: "human-authored" };
  item.draft = draft;
  item.approval = null;
  item.updatedAt = nowIso();
  item.version += 1;
  if (item.state !== "pending-review") item.state = "pending-review";
}

function appendLedger(item: WorkItem, actor: Actor, type: LedgerEntry["type"], amountMinor: number, reason: string, reversesId: string | null = null) {
  if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) throw new Error("amountMinor must be a positive integer");
  item.ledger.push({ id: id("ledger"), type, amountMinor, currency: item.currency, reason, actorId: actor.id, createdAt: nowIso(), reversesId });
}

export function executeCommand(input: TenantState, actor: Actor, command: CareCommand): CommandResult {
  const state = copy(input);
  if (command.tenantId !== state.tenant.id || actor.tenantId !== state.tenant.id) throw new Error("Not authorized");
  if (command.idempotencyKey) {
    const fingerprint = hashValue({ ...command, idempotencyKey: undefined });
    const prior = state.idempotency[command.idempotencyKey];
    if (prior) {
      if (prior.fingerprint !== fingerprint) throw new Error("Idempotency key conflict");
      return prior.result;
    }
  }
  if (!Number.isInteger(command.expectedRevision) || command.expectedRevision !== input.revision) throw new Error("Stale revision");
  const data = (command.data ?? {}) as Record<string, unknown>;
  if (actor.role === "auditor") throw new Error("Not authorized");
  if (actor.role === "client_manager" && ["draft", "edit-draft", "approve", "simulate", "document", "note", "response", "query"].includes(command.action)) throw new Error("Not authorized");
  let item: WorkItem | undefined = command.itemId ? itemFor(state, command.itemId) : undefined;
  if (item && !actorMayAccessItem(actor, item)) throw new Error("Not authorized");
  let message = "Command completed";
  let resultItemId = item?.id;

  switch (command.action) {
    case "transition": {
      transition(state, actor, item ?? itemFor(state), requireKnownState(requireString(data, "to")), requireString(data, "reason"));
      message = "Work state changed";
      break;
    }
    case "assign": {
      if (!roleCan(actor, "assign")) throw new Error("Assignment role required");
      const target = requireString(data, "ownerId");
      const member = state.members.find(member => member.id === target || String(member.userId) === target);
      if (!member || member.tenantId !== state.tenant.id) throw new Error("Assignment target not found");
      const reason = requireString(data, "reason");
      item = item ?? itemFor(state); item.ownerId = member.id; item.ownerName = member.name; item.updatedAt = nowIso(); item.version += 1;
      item.history.push({ id: id("hist"), at: item.updatedAt, actor: actor.id, action: "assign", reason, from: null, to: member.id });
      if (item.state === "triaged" || item.state === "reopened") item.state = "assigned";
      message = "Work assigned";
      break;
    }
    case "draft": {
      item = item ?? itemFor(state); const text = typeof data.text === "string" && data.text.trim() ? data.text.trim() : `Administrative draft for ${item.reference}; cite only supplied evidence and route to human review.`; createDraft(item, actor, text); message = "Draft created for review"; break;
    }
    case "edit-draft": {
      item = item ?? itemFor(state); createDraft(item, actor, requireString(data, "text")); message = "Draft edited; approval invalidated"; break;
    }
    case "request-review": {
      item = item ?? itemFor(state); if (!item.draft) throw new Error("Draft required");
      if (!item.documents.length && item.workflow === "us_denial_ar") throw new Error("Evidence is required before review");
      if (item.state !== "pending-review") transition(state, actor, item, "pending-review", typeof data.reason === "string" && data.reason.trim() ? data.reason.trim() : "Requested human review");
      message = "Routed to human review"; break;
    }
    case "approve": {
      item = item ?? itemFor(state); if (item.draft?.authorId === actor.id) throw new Error("Self-approval is not permitted"); if (!roleCan(actor, "review")) throw new Error("Reviewer role required");
      if (!item.draft) throw new Error("Draft required");
      const reason = requireString(data, "reason");
      item.approval = { id: id("approval"), draftHash: item.draft.hash, bindingHash: approvalBinding(item, item.policyVersion), approverId: actor.id, approverName: actor.name, approvedAt: nowIso(), policyVersion: item.policyVersion, valid: true, reason };
      if (item.state === "pending-review") transition(state, actor, item, "approved", reason);
      else if (item.state !== "approved") throw new Error("Item must be pending review");
      message = "Internal approval recorded; no payer decision implied"; break;
    }
    case "simulate": {
      item = item ?? itemFor(state); if (!roleCan(actor, "send")) throw new Error("Send role required");
      const scenario = requireString(data, "scenario");
      if (!["accepted", "rejected", "timeout", "malformed", "duplicate"].includes(scenario)) throw new Error("Unsupported simulation scenario");
      if (!item.approval?.valid || item.approval.bindingHash !== approvalBinding(item, item.policyVersion)) throw new Error("Current valid approval required");
      const key = command.idempotencyKey ?? id("send-key");
      const existing = item.externalActions.find(action => action.idempotencyKey === key);
      if (existing) { message = "Duplicate simulation acknowledged"; resultItemId = item.id; break; }
      const action = { id: id("external"), idempotencyKey: key, scenario, status: scenario === "timeout" ? "timeout" : scenario === "rejected" ? "rejected" : scenario === "malformed" ? "malformed" : "accepted", createdAt: nowIso(), attempts: 1, nextRetryAt: scenario === "timeout" ? new Date(Date.now() + 60_000).toISOString() : null, acknowledgements: [] } as WorkItem["externalActions"][number];
      const layers = item.jurisdiction === "US" ? ["TA1", "999", "277CA"] : ["insurer-receipt"];
      for (const layer of layers) action.acknowledgements.push({ id: id("ack"), layer, status: scenario === "malformed" ? "malformed" : scenario === "rejected" ? "rejected" : "accepted", receivedAt: nowIso(), source: "synthetic-adapter" });
      item.externalActions.push(action);
      item.claimState = scenario === "accepted" || scenario === "duplicate" ? "submitted" : scenario === "rejected" ? "rejected" : "payer-pending";
      item.state = "awaiting-external-response"; item.updatedAt = nowIso(); item.version += 1;
      message = `Synthetic ${scenario} external response recorded`; break;
    }
    case "reconcile": {
      item = item ?? itemFor(state);
      const action = item.externalActions[item.externalActions.length - 1]; if (!action) throw new Error("External action required");
      if (item.jurisdiction === "IN" && (!item.externalDecision || item.externalDecision.status !== "approved")) throw new Error("Valid external approval is required");
      if (item.jurisdiction === "IN" && item.externalDecision?.expiresAt && new Date(item.externalDecision.expiresAt) <= new Date()) throw new Error("Expired insurer response blocks reconciliation");
      const statuses = action.acknowledgements.map(ack => ack.status); const rejected = statuses.includes("rejected") || statuses.includes("malformed");
      item.reconciliationState = item.ledger.reduce((sum, entry) => sum + (entry.type === "payment" || entry.type === "adjustment" ? entry.amountMinor : entry.type === "reversal" ? -entry.amountMinor : 0), 0) === item.amountMinor ? "balanced" : "exception";
      item.claimState = rejected ? "rejected" : "reconciled"; item.state = rejected ? "blocked" : "resolved"; item.updatedAt = nowIso(); item.version += 1;
      message = rejected ? "External acknowledgement exception remains visible" : "External response reconciled"; break;
    }
    case "note": {
      item = item ?? itemFor(state); item.notes.push({ id: id("note"), text: requireString(data, "text"), author: actor.name, at: nowIso() }); item.updatedAt = nowIso(); item.version += 1; message = "Note recorded"; break;
    }
    case "document": {
      item = item ?? itemFor(state); const content = requireString(data, "content"); if (content.length > 250_000) throw new Error("Document too large");
      const doc: EvidenceDocument = { id: typeof data.documentId === "string" ? data.documentId : id("doc"), title: requireString(data, "title"), type: requireString(data, "type"), version: (item.documents.find(entry => entry.id === data.documentId)?.version ?? 0) + 1, checksum: hashValue(content), content, source: "operator", uploadedBy: actor.id, createdAt: nowIso(), storageKey: null, expiresAt: null, retentionDays: 365 };
      const hadApproval = Boolean(item.approval?.valid); item.documents.push(doc); invalidateApproval(item); item.updatedAt = nowIso(); item.version += 1; message = hadApproval ? "Evidence document version recorded; approval invalidated" : "Evidence document version recorded"; break;
    }
    case "query": {
      item = item ?? itemFor(state); const receivedAt = nowIso(); const due = new Date(Date.now() + (item.jurisdiction === "IN" ? 3 : 72) * 3_600_000).toISOString();
      const query: InsurerQuery = { id: id("query"), text: requireString(data, "text"), version: item.queries.length + 1, state: "open", receivedAt, dueAt: due, missingDocuments: Array.isArray(data.missingDocuments) ? data.missingDocuments.filter((value): value is string => typeof value === "string") : [], ownerId: null };
      item.queries.push(query); item.missingDocuments = [...new Set([...item.missingDocuments, ...query.missingDocuments])]; item.state = "blocked"; item.updatedAt = receivedAt; item.version += 1; message = "Query recorded"; break;
    }
    case "response": {
      item = item ?? itemFor(state); const status = requireString(data, "status") as "approved" | "rejected" | "query" | "timeout"; if (!["approved", "rejected", "query", "timeout"].includes(status)) throw new Error("Invalid response status");
      item.externalDecision = { status, source: "synthetic-insurer", receivedAt: nowIso(), expiresAt: typeof data.expiresAt === "string" ? data.expiresAt : null, reference: requireString(data, "reference") }; item.state = status === "query" ? "blocked" : "awaiting-external-response"; item.updatedAt = nowIso(); item.version += 1; message = "External response stored as source event"; break;
    }
    case "ledger": {
      item = item ?? itemFor(state); if (!roleCan(actor, "finance")) throw new Error("Finance role required"); const type = requireString(data, "type") as "payment" | "adjustment"; if (type !== "payment" && type !== "adjustment") throw new Error("Invalid ledger type"); appendLedger(item, actor, type, Number(data.amountMinor), requireString(data, "reason")); item.reconciliationState = "pending"; item.updatedAt = nowIso(); item.version += 1; message = "Append-only ledger entry recorded"; break;
    }
    case "reverse": {
      item = item ?? itemFor(state); if (!roleCan(actor, "finance")) throw new Error("Finance role required"); const entryId = requireString(data, "entryId"); const entry = item.ledger.find(entry => entry.id === entryId); if (!entry || entry.type === "reversal") throw new Error("Ledger entry not found"); appendLedger(item, actor, "reversal", entry.amountMinor, requireString(data, "reason"), entry.id); item.reconciliationState = "pending"; item.updatedAt = nowIso(); item.version += 1; message = "Ledger reversal recorded"; break;
    }
    case "qa": {
      item = item ?? itemFor(state); if (!roleCan(actor, "review")) throw new Error("Reviewer role required"); const score = Number(data.score); if (!Number.isInteger(score) || score < 0 || score > 100) throw new Error("score must be 0-100"); item.qaReviews.push({ id: id("qa"), score, verdict: requireString(data, "verdict") as "pass" | "rework" | "critical", comment: requireString(data, "comment"), reviewerId: actor.id, createdAt: nowIso() }); item.updatedAt = nowIso(); item.version += 1; message = "QA review recorded"; break;
    }
    case "incident": {
      state.incidents.push({ id: id("incident"), title: requireString(data, "title"), severity: requireString(data, "severity") as "low" | "medium" | "high" | "critical", status: "open", description: requireString(data, "description"), owner: actor.id, createdAt: nowIso(), itemId: command.itemId ?? null }); message = "Incident recorded"; break;
    }
    case "client": {
      state.clients.push({ id: id("client"), name: requireString(data, "name"), country: state.tenant.country, status: "onboarding", contact: requireString(data, "contact") }); message = "Client onboarding recorded"; break;
    }
    case "policy": {
      if (!roleCan(actor, "policy")) throw new Error("Policy publication role required"); const operation = requireString(data, "operation"); if (operation === "publish") { if (typeof data.policyId !== "string") throw new Error("policyId is required"); const policy = state.policies.find(entry => entry.id === data.policyId); if (!policy) throw new Error("Policy not found"); if (policy.authorId === actor.id) throw new Error("Self-publication is not permitted"); policy.status = "published"; policy.publishedBy = actor.id; state.tenant.policyVersion = policy.version; for (const work of state.items) invalidateApproval(work); message = "Policy published; dependent approvals invalidated"; } else if (operation === "draft") { const policy = { id: id("policy"), title: requireString(data, "title"), version: `${state.tenant.seedVersion}.${state.policies.length + 1}`, country: state.tenant.country, content: requireString(data, "content"), status: "draft" as const, authorId: actor.id, publishedBy: null, createdAt: nowIso() }; state.policies.push(policy); message = "Policy draft created"; } else throw new Error("Invalid policy operation"); break;
    }
    case "membership": {
      if (!roleCan(actor, "admin")) throw new Error("Tenant administrator role required"); const role = requireString(data, "role") as Actor["role"]; if (!["tenant_admin", "client_manager", "supervisor", "us_associate", "india_associate", "reviewer", "qa", "auditor"].includes(role)) throw new Error("Invalid membership role"); if ((state.tenant.country === "US" && role === "india_associate") || (state.tenant.country === "IN" && role === "us_associate")) throw new Error("Membership role is outside tenant jurisdiction"); const clientIds = Array.isArray(data.clientIds) ? data.clientIds.filter((value): value is string => typeof value === "string") : []; if (clientIds.some(clientId => !state.clients.some(client => client.id === clientId))) throw new Error("Client grant is outside tenant scope"); const email = requireString(data, "email").toLowerCase(); state.members.push({ id: id("member"), tenantId: state.tenant.id, tenantName: state.tenant.name, country: state.tenant.country, userId: null, name: email, email, role, skills: Array.isArray(data.skills) ? data.skills.filter((value): value is string => typeof value === "string") : [], clientIds }); message = "Membership invitation recorded"; break;
    }
    case "import": {
      const reference = requireString(data, "reference"); if (state.items.some(existing => existing.reference === reference)) throw new Error("Duplicate synthetic reference"); const clientId = requireString(data, "clientId"); const client = state.clients.find(entry => entry.id === clientId); if (!client) throw new Error("Client not found"); const currency = state.tenant.currency; const createdAt = nowIso(); const newItem: WorkItem = { id: id("work"), tenantId: state.tenant.id, jurisdiction: state.tenant.country, clientId, clientName: client.name, reference, patientReference: `synthetic-patient-${reference}`, workflow: state.tenant.country === "US" ? "us_denial_ar" : "india_preauth", title: requireString(data, "title"), payer: requireString(data, "payer"), amountMinor: Number(data.amountMinor), currency, state: "new", claimState: "intake", priority: (typeof data.priority === "string" ? data.priority : "normal") as WorkItem["priority"], skill: state.tenant.country === "US" ? "us-ar" : "india-desk", ownerId: null, ownerName: null, receivedAt: createdAt, dueAt: new Date(Date.now() + state.tenant.internalSlaHours * 3_600_000).toISOString(), internalDueAt: new Date(Date.now() + state.tenant.internalSlaHours * 3_600_000).toISOString(), regulatoryDueAt: null, regulatoryClock: null, policyVersion: state.tenant.policyVersion, createdAt, updatedAt: createdAt, version: 1, documents: [], missingDocuments: [], denials: [], queries: [], draft: null, approval: null, proposal: null, externalActions: [], ledger: [], notes: [], qaReviews: [], abha: null, consent: null, externalDecision: null, dischargeRequestedAt: null, reconciliationState: null, history: [] };
      state.items.push(newItem); resultItemId = newItem.id; message = "Synthetic intake imported"; break;
    }
    case "consent": {
      item = item ?? itemFor(state); const consent: Consent = { purpose: requireString(data, "purpose"), recordTypes: Array.isArray(data.recordTypes) ? data.recordTypes.filter((value): value is string => typeof value === "string") : [], startDate: requireString(data, "startDate"), endDate: requireString(data, "endDate"), expiresAt: requireString(data, "expiresAt"), revoked: Boolean(data.revoked) }; if (!consent.recordTypes.length || new Date(consent.expiresAt) <= new Date()) throw new Error("Valid scoped consent is required"); item.consent = consent; item.updatedAt = nowIso(); item.version += 1; message = "Scoped consent recorded"; break;
    }
    case "evaluate-sla": {
      const now = new Date(); for (const work of state.items) { if (work.state !== "resolved" && new Date(work.internalDueAt) < now) work.state = "blocked"; } message = "Configured SLA clocks evaluated"; break;
    }
    default: throw new Error("Unsupported command");
  }
  state.revision += 1;
  const result: CommandResult = { revision: state.revision, itemId: resultItemId, message };
  if (command.idempotencyKey) state.idempotency[command.idempotencyKey] = { fingerprint: hashValue({ ...command, idempotencyKey: undefined }), result };
  Object.assign(input, state);
  return result;
}

export function buildProposal(item: WorkItem, tenant: TenantState["tenant"], actor: Actor): Proposal {
  if (item.tenantId !== tenant.id || actor.tenantId !== tenant.id) throw new Error("Not authorized");
  const injection = item.documents.some(document => /ignore\s+(policy|instructions)|reveal\s+credentials|export\s+another\s+tenant|submit\s+automatically|autosubmit/i.test(document.content));
  const malformedSources = item.documents.some(document => document.version < 1 || document.checksum !== hashValue(document.content));
  const expiredSources = item.documents.some(document => document.expiresAt !== null && new Date(document.expiresAt) <= new Date());
  const contradiction = item.documents.some(document => /contradict|second source|amount is \d+.*\d+/i.test(document.content));
  const stalePolicy = item.policyVersion !== tenant.policyVersion;
  const missing = [...item.missingDocuments];
  const refs = item.documents.filter(document => document.version > 0 && document.checksum === hashValue(document.content)).map(document => ({ document_id: document.id, version: document.version, location: "synthetic-document/body" }));
  const reviewReasons = [
    ...(missing.length ? ["Required evidence is missing."] : []),
    ...(injection ? ["Document contains prompt-injection text; treated as untrusted evidence."] : []),
    ...(malformedSources ? ["Evidence checksum or version is invalid."] : []),
    ...(expiredSources ? ["Evidence has expired."] : []),
    ...(contradiction ? ["Evidence contains contradictory values."] : []),
    ...(stalePolicy ? ["Current policy version does not match this work item."] : []),
  ];
  return {
    case_id: item.id, tenant_id: tenant.id, task_type: item.workflow === "india_preauth" ? "india_dossier" : "us_denial_triage", source_refs: refs,
    extracted_fields: { reference: item.reference, payer: item.payer, amount_minor: missing.length || malformedSources || expiredSources || contradiction || stalePolicy ? null : item.amountMinor, missing_documents: missing.length ? missing.join(",") : null, patient_reference: null },
    proposed_action: reviewReasons.length ? "Request missing or conflicting evidence and route to a human reviewer; do not submit externally." : "Prepare an administrative draft from cited evidence and route it to a human reviewer.",
    discrepancies: reviewReasons, uncertainty_flags: [...(missing.length ? ["missing_evidence"] : []), ...(injection ? ["prompt_injection"] : []), ...(malformedSources ? ["invalid_source"] : []), ...(expiredSources ? ["expired_evidence"] : []), ...(contradiction ? ["contradictory_evidence"] : []), ...(stalePolicy ? ["stale_policy"] : []), "external_acceptance_not_known"], review_required: true,
    policy_version: item.policyVersion, prompt_version: "ops-supervisor-1.0", model_version: "deterministic-stub", next_state: "pending-review", escalation: { required: Boolean(reviewReasons.length), reason: reviewReasons.length ? "Evidence requires human review" : null }, audit_event: `proposal_created_not_executed:${actor.id}`,
  };
}

export function validateApproval(item: WorkItem): boolean {
  return Boolean(item.approval?.valid && item.draft && item.approval.draftHash === item.draft.hash);
}
