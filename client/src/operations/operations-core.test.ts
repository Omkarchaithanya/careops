import { describe, expect, it } from "vitest";
import type { ResearchAnswer } from "../../../shared/research";
import {
  attachWorkEvidence,
  createWorkItem,
  filterWorkItems,
  recordWorkReview,
  toggleWorkCheck,
  transitionWorkItem,
  updateWorkItem,
  workAsJson,
  workCounts,
} from "./operations-core";
import type { WorkItem, WorkItemInput } from "./operations-core";

const firstNow = "2026-12-03T04:00:00.000Z";
const laterNow = "2026-12-03T05:00:00.000Z";

const input: WorkItemInput = {
  title: "Review public payer guidance",
  industry: "healthcare",
  market: "US",
  service: "Prior authorization research",
  ownerLabel: "Research desk",
  priority: "normal",
  dueAt: "2026-12-04T04:00:00.000Z",
  notes: "Use public sources only.",
  checkLabels: ["Check source scope", "Check quotation", "Check caveats"],
};

function item(overrides: Partial<WorkItemInput> = {}, id = "work-1"): WorkItem {
  return createWorkItem({ ...input, ...overrides }, id, firstNow);
}

function answer(id = "answer-1"): ResearchAnswer {
  return {
    id,
    question: "What does the public guidance say?",
    country: "US",
    status: "verified-excerpts",
    mode: "direct-source",
    searchedAt: firstNow,
    completedAt: laterNow,
    model: null,
    promptVersion: "public-source-extract-v1",
    evidence: [
      {
        id: "evidence-1",
        url: "https://example.test/guidance",
        title: "Official guidance",
        domain: "example.test",
        quote: "An exact public quotation.",
        context: "The surrounding public source context.",
        retrievedAt: laterNow,
        contentHash: "hash-1",
        sourceDate: null,
        verification: "exact-source-match",
      },
    ],
    rejectedSources: [],
    warnings: ["Source scope is not independently classified."],
    message: "Verified excerpts only.",
  };
}

function doneItem(): WorkItem {
  let current = item();
  current = transitionWorkItem(current, "in-progress", laterNow);
  current = toggleWorkCheck(current, "check-1", "2026-12-03T05:01:00.000Z");
  current = toggleWorkCheck(current, "check-2", "2026-12-03T05:02:00.000Z");
  current = toggleWorkCheck(current, "check-3", "2026-12-03T05:03:00.000Z");
  current = transitionWorkItem(
    current,
    "in-review",
    "2026-12-03T05:04:00.000Z"
  );
  current = recordWorkReview(
    current,
    "All public-source checks are complete and caveats are recorded.",
    "2026-12-03T05:05:00.000Z"
  );
  return transitionWorkItem(current, "done", "2026-12-03T05:06:00.000Z");
}

describe("operations planning core", () => {
  it("creates an empty queued item with only supplied identity and timestamps", () => {
    const created = item({}, "provided-id");
    expect(created.id).toBe("provided-id");
    expect(created.status).toBe("queued");
    expect(created.createdAt).toBe(firstNow);
    expect(created.updatedAt).toBe(firstNow);
    expect(created.reviewNote).toBe("");
    expect(created.linkedAnswers).toEqual([]);
    expect(created.checks.map(check => check.id)).toEqual([
      "check-1",
      "check-2",
      "check-3",
    ]);
    expect(created.events).toEqual([
      { at: firstNow, message: "Work item created" },
    ]);
  });

  it("keeps updates and check toggles immutable and clears review quality on edits", () => {
    let current = transitionWorkItem(item(), "in-progress", laterNow);
    current = toggleWorkCheck(current, "check-1", "2026-12-03T05:01:00.000Z");
    current = toggleWorkCheck(current, "check-2", "2026-12-03T05:02:00.000Z");
    current = toggleWorkCheck(current, "check-3", "2026-12-03T05:03:00.000Z");
    current = transitionWorkItem(
      current,
      "in-review",
      "2026-12-03T05:04:00.000Z"
    );
    current = recordWorkReview(
      current,
      "A substantive review of all three checks.",
      "2026-12-03T05:05:00.000Z"
    );
    const before = structuredClone(current);
    const changed = updateWorkItem(
      current,
      { notes: "Updated public planning note." },
      "2026-12-03T05:06:00.000Z"
    );
    expect(current).toEqual(before);
    expect(changed.notes).toBe("Updated public planning note.");
    expect(changed.reviewNote).toBe("");
    expect(changed.checks.every(check => check.done)).toBe(true);
  });

  it("enforces the state gate and completion prerequisites", () => {
    const queued = item();
    expect(() => transitionWorkItem(queued, "in-review", laterNow)).toThrow(
      /Cannot transition/
    );
    const inProgress = transitionWorkItem(queued, "in-progress", laterNow);
    expect(() =>
      transitionWorkItem(inProgress, "done", "2026-12-03T05:01:00.000Z")
    ).toThrow(/Cannot transition/);
    const checked = toggleWorkCheck(
      inProgress,
      "check-1",
      "2026-12-03T05:01:00.000Z"
    );
    const review = transitionWorkItem(
      checked,
      "in-review",
      "2026-12-03T05:02:00.000Z"
    );
    expect(() =>
      recordWorkReview(
        review,
        "A substantive review note.",
        "2026-12-03T05:03:00.000Z"
      )
    ).toThrow(/checks/);
  });

  it("requires all checks and a substantive review before done", () => {
    let current = transitionWorkItem(item(), "in-progress", laterNow);
    current = transitionWorkItem(
      current,
      "in-review",
      "2026-12-03T05:01:00.000Z"
    );
    expect(() =>
      recordWorkReview(current, "Too short", "2026-12-03T05:02:00.000Z")
    ).toThrow(/checks/);
    expect(() =>
      transitionWorkItem(current, "done", "2026-12-03T05:02:00.000Z")
    ).toThrow(/checks/);
    current = toggleWorkCheck(current, "check-1", "2026-12-03T05:03:00.000Z");
    current = toggleWorkCheck(current, "check-2", "2026-12-03T05:04:00.000Z");
    current = toggleWorkCheck(current, "check-3", "2026-12-03T05:05:00.000Z");
    expect(() =>
      transitionWorkItem(current, "done", "2026-12-03T05:06:00.000Z")
    ).toThrow(/review note/);
    current = recordWorkReview(
      current,
      "All checks are complete and the source caveats are clear.",
      "2026-12-03T05:07:00.000Z"
    );
    expect(
      transitionWorkItem(current, "done", "2026-12-03T05:08:00.000Z").status
    ).toBe("done");
  });

  it("reopens done work by resetting checks and review, while blocking done mutations", () => {
    const done = doneItem();
    expect(() =>
      updateWorkItem(
        done,
        { title: "A changed public planning title" },
        laterNow
      )
    ).toThrow(/done/);
    expect(() => toggleWorkCheck(done, "check-1", laterNow)).toThrow(/done/);
    expect(() =>
      recordWorkReview(done, "Another substantive note", laterNow)
    ).toThrow(/done/);
    const reopened = transitionWorkItem(
      done,
      "in-progress",
      "2026-12-03T06:00:00.000Z"
    );
    expect(reopened.status).toBe("in-progress");
    expect(reopened.checks.every(check => !check.done)).toBe(true);
    expect(reopened.reviewNote).toBe("");
  });

  it("rejects invalid dates, enums, duplicate checks, and obvious identifiers", () => {
    expect(() => item({ title: "Short" })).toThrow(/title/);
    expect(() => item({ dueAt: "tomorrow" })).toThrow(/ISO/);
    expect(() =>
      item({ priority: "urgentish" as WorkItemInput["priority"] })
    ).toThrow(/priority/);
    expect(() => item({ market: "UK" as WorkItemInput["market"] })).toThrow(
      /market/
    );
    expect(() => item({ checkLabels: ["Same check", "same check"] })).toThrow(
      /unique/
    );
    expect(() => item({ ownerLabel: "person@example.com" })).toThrow(
      /personal identifiers/
    );
    expect(() =>
      item({ notes: "Review patient record MRN-12345 before sending." })
    ).toThrow(/patient-record/);
    expect(() => item({ notes: "bank account number: 123456789012" })).toThrow(
      /personal identifiers/
    );
    expect(() =>
      item({
        checkLabels: ["Patient identifiers and private records excluded"],
      })
    ).not.toThrow();
  });

  it("enforces bounded field and checklist inputs", () => {
    expect(() => item({ service: "" })).toThrow(/service/);
    expect(() => item({ ownerLabel: "x".repeat(81) })).toThrow(/ownerLabel/);
    expect(() => item({ notes: "x".repeat(2001) })).toThrow(/notes/);
    expect(() => item({ checkLabels: ["ok"] })).toThrow(/checkLabels/);
    expect(() =>
      item({
        checkLabels: Array.from(
          { length: 9 },
          (_, index) => `Check ${index + 1}`
        ),
      })
    ).toThrow(/checkLabels/);
    expect(() => createWorkItem(input, "work-2", "not-a-date")).toThrow(/now/);
  });

  it("accepts only verified nonempty evidence, preserves snapshots, and caps links at three", () => {
    let current = item();
    const source = answer("a1");
    current = attachWorkEvidence(current, source, laterNow);
    source.evidence[0].quote = "Mutated after attachment";
    expect(current.linkedAnswers[0].evidence[0].quote).toBe(
      "An exact public quotation."
    );
    expect(() =>
      attachWorkEvidence(current, answer("a1"), "2026-12-03T05:01:00.000Z")
    ).toThrow(/already attached/);
    expect(() =>
      attachWorkEvidence(
        current,
        { ...answer("empty"), evidence: [], status: "verified-excerpts" },
        "2026-12-03T05:02:00.000Z"
      )
    ).toThrow(/nonempty/);
    expect(() =>
      attachWorkEvidence(
        current,
        { ...answer("none"), status: "no-verified-answer", evidence: [] },
        "2026-12-03T05:03:00.000Z"
      )
    ).toThrow(/verified-excerpts/);
    current = attachWorkEvidence(
      current,
      answer("a2"),
      "2026-12-03T05:04:00.000Z"
    );
    current = attachWorkEvidence(
      current,
      answer("a3"),
      "2026-12-03T05:05:00.000Z"
    );
    expect(() =>
      attachWorkEvidence(current, answer("a4"), "2026-12-03T05:06:00.000Z")
    ).toThrow(/at most 3/);
  });

  it("blocks evidence on done items and bounds local events to the latest 100", () => {
    const done = doneItem();
    expect(() =>
      attachWorkEvidence(done, answer(), "2026-12-03T07:00:00.000Z")
    ).toThrow(/done/);
    let current = item();
    for (let index = 0; index < 105; index += 1) {
      current = updateWorkItem(
        current,
        { notes: `Public note ${index}` },
        firstNow
      );
    }
    expect(current.events).toHaveLength(100);
    expect(current.events[0].message).toBe("Work item updated");
  });

  it("filters by query and all requested dimensions without changing input order", () => {
    const commerce = item(
      {
        title: "Review public commerce returns",
        industry: "commerce",
        service: "Returns workflow",
        priority: "high",
      },
      "commerce"
    );
    const finance = item(
      {
        title: "Review public finance controls",
        industry: "finance",
        service: "Accounting back office",
        priority: "urgent",
      },
      "finance"
    );
    const items = [commerce, finance];
    expect(
      filterWorkItems(items, {
        query: "returns",
        industry: "ALL",
        status: "ALL",
        priority: "ALL",
      }).map(work => work.id)
    ).toEqual(["commerce"]);
    expect(
      filterWorkItems(items, {
        query: "",
        industry: "finance",
        status: "ALL",
        priority: "urgent",
      }).map(work => work.id)
    ).toEqual(["finance"]);
    expect(
      filterWorkItems(items, {
        query: "",
        industry: "ALL",
        status: "queued",
        priority: "ALL",
      })
    ).toHaveLength(2);
  });

  it("counts open, review, done, and overdue items against the supplied now", () => {
    const overdue = item({ dueAt: "2026-12-02T04:00:00.000Z" }, "overdue");
    let review = transitionWorkItem(
      item({ dueAt: "2026-12-03T06:00:00.000Z" }, "review"),
      "in-progress",
      laterNow
    );
    review = transitionWorkItem(
      review,
      "in-review",
      "2026-12-03T05:01:00.000Z"
    );
    const done = doneItem();
    expect(workCounts([overdue, review, done], laterNow)).toEqual({
      total: 3,
      open: 2,
      inReview: 1,
      overdue: 1,
      done: 1,
    });
  });

  it("exports the complete planning snapshot with the exact envelope and notice", () => {
    const legacyAnswer = answer();
    const withEvidence = attachWorkEvidence(item(), legacyAnswer, laterNow);
    const exported = JSON.parse(workAsJson([withEvidence], laterNow)) as {
      version: number;
      kind: string;
      exportedAt: string;
      notice: string;
      items: WorkItem[];
    };
    expect(exported.version).toBe(1);
    expect(exported.kind).toBe("careops-planning-export");
    expect(exported.exportedAt).toBe(laterNow);
    expect(exported.notice).toBe(
      "Non-sensitive planning copy; self-review is not independent approval. Not a certified audit or database backup."
    );
    expect(exported.items[0].events).toHaveLength(2);
    expect(exported.items[0].checks).toHaveLength(3);
    expect(exported.items[0].linkedAnswers[0]).toEqual({
      ...legacyAnswer,
      industry: "healthcare",
    });
    expect(legacyAnswer.industry).toBeUndefined();
  });
});
