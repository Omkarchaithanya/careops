import type { Actor, Proposal, Tenant, WorkItem } from "@shared/careops";
import { buildProposal } from "./engine";

export type ProposalTask = "us_denial_triage" | "india_dossier" | "qa_audit" | "intake_extraction" | "eligibility_summary" | "business_analytics";

/** Proposal-only gateway. It has no tools, credentials, mutation callback, or cross-tenant lookup. */
export function propose(item: WorkItem, tenant: Tenant, actor: Actor, requestedTask?: ProposalTask): Proposal {
  const proposal = buildProposal(item, tenant, actor);
  if (requestedTask && requestedTask !== proposal.task_type) {
    return { ...proposal, task_type: requestedTask, discrepancies: [...proposal.discrepancies, "Requested task differs from workflow pack."], review_required: true };
  }
  return proposal;
}
