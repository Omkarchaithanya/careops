import type { Bundle, BundleEntry, Patient, Claim, DocumentReference } from "@medplum/fhirtypes";
import type { WorkItem } from "@shared/careops";

/** Synthetic adapter only; this is not a FHIR server or claim-conformance implementation. */
export function toSyntheticBundle(item: WorkItem): Bundle {
  const patient: Patient = { resourceType: "Patient", id: item.patientReference, identifier: [{ system: "https://careops.invalid/synthetic", value: item.patientReference }] };
  const claim: Claim = { resourceType: "Claim", id: item.reference, type: { coding: [{ system: "https://careops.invalid/synthetic-claim-type", code: "synthetic" }] }, status: "active", use: "claim", patient: { reference: `Patient/${item.patientReference}` }, created: item.createdAt, provider: { display: item.clientName }, priority: { coding: [{ code: item.priority }] }, insurance: [{ sequence: 1, focal: true, coverage: { display: item.payer } }], total: { value: item.amountMinor / 100, currency: item.currency } };
  const entries = item.documents.map((document): BundleEntry => ({ fullUrl: `urn:careops:${document.id}:v${document.version}`, resource: { resourceType: "DocumentReference", id: document.id, status: "current", date: document.createdAt, description: document.title, content: [{ attachment: { contentType: document.type, title: document.title, hash: document.checksum } }] } as DocumentReference }));
  return { resourceType: "Bundle", type: "collection", id: `bundle-${item.id}`, timestamp: item.updatedAt, entry: [{ fullUrl: `urn:careops:Patient/${patient.id}`, resource: patient }, { fullUrl: `urn:careops:Claim/${claim.id}`, resource: claim }, ...entries] };
}
