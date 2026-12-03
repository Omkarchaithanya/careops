export const COUNTRIES = ["US", "IN"] as const;
export type Country = (typeof COUNTRIES)[number];
export const WORK_STATES = ["new", "triaged", "assigned", "in-progress", "blocked", "pending-review", "approved", "awaiting-external-response", "resolved", "reopened", "cancelled"] as const;
export type WorkState = (typeof WORK_STATES)[number];
export const ROLES = ["platform_admin", "tenant_admin", "client_manager", "supervisor", "us_associate", "india_associate", "reviewer", "qa", "auditor"] as const;
export type Role = (typeof ROLES)[number];
export const COMMANDS = ["transition", "assign", "draft", "edit-draft", "request-review", "approve", "simulate", "reconcile", "note", "document", "query", "response", "ledger", "reverse", "qa", "incident", "client", "policy", "membership", "import", "consent", "evaluate-sla"] as const;
export type CommandName = (typeof COMMANDS)[number];
export type Priority = "urgent" | "high" | "normal" | "low";
export interface Tenant {
  id: string; name: string; country: Country; timezone: string; currency: "USD" | "INR";
  policyVersion: string; seedVersion: string; internalSlaHours: number;
  calendar: { workingDays: number[]; startHour: number; endHour: number; holidays: string[] };
}
export interface Membership {
  id: string; tenantId: string; tenantName: string; country: Country;
  userId: number | null; name: string; email?: string; role: Role; skills: string[]; clientIds: string[];
}
export interface Actor { id: string; userId: number; name: string; tenantId: string; role: Role; skills: string[]; clientIds: string[] }
export interface Client { id: string; name: string; country: Country; status: "active" | "onboarding"; contact: string }
export interface Policy { id: string; title: string; version: string; country: Country; content: string; status: "draft" | "published" | "retired"; authorId: string; publishedBy: string | null; createdAt: string }
export interface EvidenceDocument {
  id: string; title: string; type: string; version: number; checksum: string; content: string;
  source: string; uploadedBy: string; createdAt: string; storageKey: string | null; expiresAt: string | null; retentionDays: number;
}
export interface Proposal {
  case_id: string; tenant_id: string; task_type: "us_denial_triage" | "india_dossier" | "qa_audit" | "intake_extraction" | "eligibility_summary" | "business_analytics";
  source_refs: { document_id: string; version: number; location: string }[];
  extracted_fields: Record<string, string | number | null>;
  proposed_action: string; discrepancies: string[]; uncertainty_flags: string[]; review_required: true;
  policy_version: string; prompt_version: string; model_version: string;
  next_state: WorkState; escalation: { required: boolean; reason: string | null }; audit_event: string;
}
export interface Draft { text: string; hash: string; authorId: string; createdAt: string; promptVersion: string; modelVersion: string }
export interface Approval { id: string; draftHash: string; bindingHash: string; approverId: string; approverName: string; approvedAt: string; policyVersion: string; valid: boolean; reason: string }
export interface Acknowledgement { id: string; layer: string; status: "accepted" | "rejected" | "malformed"; receivedAt: string; source: string }
export interface ExternalAction { id: string; idempotencyKey: string; scenario: string; status: "queued" | "accepted" | "rejected" | "timeout" | "malformed"; createdAt: string; attempts: number; nextRetryAt: string | null; acknowledgements: Acknowledgement[] }
export interface LedgerEntry { id: string; type: "charge" | "payment" | "adjustment" | "reversal"; amountMinor: number; currency: "USD" | "INR"; reason: string; actorId: string; createdAt: string; reversesId: string | null }
export interface InsurerQuery { id: string; text: string; version: number; state: "open" | "waiting-document" | "responded" | "closed"; receivedAt: string; dueAt: string; missingDocuments: string[]; ownerId: string | null }
export interface WorkHistory { id: string; at: string; actor: string; action: string; reason: string; from: string | null; to: string | null }
export interface QAReview { id: string; score: number; verdict: "pass" | "rework" | "critical"; comment: string; reviewerId: string; createdAt: string }
export interface Consent { purpose: string; recordTypes: string[]; startDate: string; endDate: string; expiresAt: string; revoked: boolean }
export interface WorkItem {
  id: string; tenantId: string; jurisdiction: Country; clientId: string; clientName: string; reference: string; patientReference: string;
  workflow: "us_denial_ar" | "india_preauth"; title: string; payer: string; amountMinor: number; currency: "USD" | "INR";
  state: WorkState; claimState: string; priority: Priority; skill: string; ownerId: string | null; ownerName: string | null;
  receivedAt: string; dueAt: string; internalDueAt: string; regulatoryDueAt: string | null; regulatoryClock: string | null;
  policyVersion: string; createdAt: string; updatedAt: string; version: number;
  documents: EvidenceDocument[]; missingDocuments: string[];
  denials: { id: string; reason: string; code: string | null; createdAt: string; sourceDocumentId: string | null }[];
  queries: InsurerQuery[]; draft: Draft | null; approval: Approval | null; proposal: Proposal | null;
  externalActions: ExternalAction[]; ledger: LedgerEntry[]; notes: { id: string; text: string; author: string; at: string }[];
  qaReviews: QAReview[]; abha: string | null; consent: Consent | null;
  externalDecision: { status: "pending" | "approved" | "rejected" | "query" | "timeout"; source: string; receivedAt: string; expiresAt: string | null; reference: string } | null;
  dischargeRequestedAt: string | null; reconciliationState: "pending" | "balanced" | "exception" | null; history: WorkHistory[];
}
export interface AuditEvent { id: string; tenantId: string; sequence: number; actor: string; action: string; resourceId: string | null; at: string; reason: string; previousHash: string; valueHash: string; eventHash: string; source: string }
export interface Incident { id: string; title: string; severity: "low" | "medium" | "high" | "critical"; status: "open" | "investigating" | "resolved"; description: string; owner: string; createdAt: string; itemId: string | null }
export interface DurableJob { id: string; tenantId: string; itemId: string | null; type: string; status: "pending" | "running" | "completed" | "dead-letter"; attempts: number; dueAt: string; lastError: string | null; idempotencyKey: string }
export interface TenantState { tenant: Tenant; revision: number; items: WorkItem[]; clients: Client[]; policies: Policy[]; members: Membership[]; incidents: Incident[]; jobs: DurableJob[]; idempotency: Record<string, { fingerprint: string; result: CommandResult }>; reportDefinitions: { id: string; name: string; fields: string[] }[] }
export interface CareSnapshot extends Omit<TenantState, "idempotency"> { role: Role; actorId: string; audit: AuditEvent[] }
export interface CareCommand { tenantId: string; expectedRevision: number; action: CommandName; itemId?: string; data?: Record<string, unknown>; idempotencyKey?: string }
export interface CommandResult { revision: number; itemId?: string; message: string }
export const roleLabel = (role: Role) => ({ platform_admin: "Platform administrator", tenant_admin: "Tenant administrator", client_manager: "Client manager", supervisor: "Operations supervisor", us_associate: "US AR associate", india_associate: "India insurance desk", reviewer: "Coder / reviewer", qa: "QA reviewer", auditor: "Security auditor" })[role];
export const stateLabel = (state: string) => state.split("-").map(s => s.charAt(0).toUpperCase() + s.slice(1)).join(" ");
