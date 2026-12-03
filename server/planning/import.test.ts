import { describe, expect, it } from "vitest";
import { HISTORICAL_IMPORT_WARNING, mergePlanningImport, parsePlanningImport, validatePlanningItems, validateResearchAnswer, type WorkItem } from "../../shared/planning";

function answer() {
  return { id: "answer-1", question: "What does the public guidance say?", country: "US", status: "verified-excerpts", mode: "direct-source", searchedAt: "2026-12-03T08:20:00.000Z", completedAt: "2026-12-03T08:21:00.000Z", model: null, promptVersion: "v1", evidence: [{ id: "evidence-1", url: "https://www.cms.gov/guidance", title: "Public guidance", domain: "www.cms.gov", quote: "A public quotation.", context: "Public context.", retrievedAt: "2026-12-03T08:21:00.000Z", contentHash: "hash", sourceDate: null as string | null, verification: "exact-source-match" }], rejectedSources: [] as Array<{url:string;reason:string}>, warnings: [] as string[], message: "Verified excerpts.", snapshotProvenance: "server-verified" };
}
function envelope() {
  return { version: 1, kind: "careops-planning-export", exportedAt: "2026-12-03T08:25:31.980Z", notice: "Historical planning export.", items: [{ id: "legacy-1", title: "Prepare public healthcare BPO research plan", industry: "healthcare", market: "US", service: "Revenue-cycle process planning", ownerLabel: "Personal planning", priority: "normal", status: "in-progress", dueAt: null, notes: "Public-only planning.", checks: [{ id: "check-1", label: "Check public scope", done: false }], reviewNote: "", linkedAnswers: [] as ReturnType<typeof answer>[], createdAt: "2026-12-03T08:20:18.137Z", updatedAt: "2026-12-03T08:25:15.598Z", events: [{ id: "event-1", at: "2026-12-03T08:20:18.137Z", message: "Created" }] }] };
}
function reorder(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(reorder);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value as Record<string, unknown>).reverse().map(([key, child]) => [key, reorder(child)]));
}
describe("durable planning import", () => {
  it("is idempotent after a MySQL-style nested object key reorder", () => {
    const imported = parsePlanningImport(JSON.stringify(envelope()));
    const merged = mergePlanningImport(reorder(imported) as WorkItem[], imported);
    expect(merged.changed).toBe(false); expect(merged.items).toHaveLength(1);
  });
  it("retains event IDs and normalizes historical provenance exactly once", () => {
    const value = envelope(); const snapshot = answer(); snapshot.warnings = [HISTORICAL_IMPORT_WARNING]; value.items[0].linkedAnswers = [snapshot];
    const item = parsePlanningImport(JSON.stringify(value))[0];
    expect(item.events[0].id).toBe("event-1");
    expect(item.linkedAnswers[0].snapshotProvenance).toBe("historical-import-unverified");
    expect(item.linkedAnswers[0].warnings.filter((warning: string) => warning === HISTORICAL_IMPORT_WARNING)).toHaveLength(1);
  });
  it("keeps unsafe rejected candidates as plain text, never as verified source links", () => {
    const snapshot = answer(); snapshot.rejectedSources = [{ url: "javascript:alert(1)", reason: "Not an HTTPS source" }];
    expect(validateResearchAnswer(snapshot).rejectedSources[0].url).toBe("javascript:alert(1)");
    const value = envelope(); value.items[0].linkedAnswers = [snapshot];
    expect(() => parsePlanningImport(JSON.stringify(value))).not.toThrow();
  });
  it.each(["https://[::1]/", "https://[fd00::1]/", "https://[::ffff:127.0.0.1]/", "https://100.64.0.1/", "https://224.0.0.1/", "https://2130706433/", "https://service.internal/", "https://example.com/", "https://www.cms.gov:8443/"])("rejects private/reserved/placeholder evidence links: %s", url => {
    const snapshot = answer(); snapshot.evidence[0].url = url;
    const value = envelope(); value.items[0].linkedAnswers = [snapshot];
    expect(() => parsePlanningImport(JSON.stringify(value))).toThrow(/public HTTPS/);
  });
  it("keeps a stored server-verified public quotation readable after refresh, without trusting imported labels", () => {
    const value = envelope(); const snapshot = answer(); snapshot.evidence[0].quote = "Public contact: information@cms.gov"; value.items[0].linkedAnswers = [snapshot];
    expect(() => validateResearchAnswer(snapshot)).not.toThrow();
    expect(() => validatePlanningItems(value.items)).not.toThrow();
    expect(() => parsePlanningImport(JSON.stringify(value))).toThrow(/identifiers/);
  });
  it("rejects imported review states that the server workflow could not create", () => {
    const value = envelope(); value.items[0].reviewNote = "Reviewed the actual public scope.";
    expect(() => parsePlanningImport(JSON.stringify(value))).toThrow(/review/i);
  });
});
