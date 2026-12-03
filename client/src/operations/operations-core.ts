import type { IndustryId } from "@shared/industries";
import { isIndustryId } from "@shared/industries";
import type { ResearchAnswer, ResearchCountry } from "@shared/research";
import { researchAnswerForExport } from "@shared/research";
import { hasObviousAccountIdentifier } from "@shared/input-boundaries";

export type WorkStatus = "queued" | "in-progress" | "in-review" | "done";
export type WorkPriority = "normal" | "high" | "urgent";

export const WORK_STATUSES: { id: WorkStatus; label: string }[] = [
  { id: "queued", label: "Queued" },
  { id: "in-progress", label: "In progress" },
  { id: "in-review", label: "In review" },
  { id: "done", label: "Done" },
];

export const WORK_PRIORITIES: { id: WorkPriority; label: string }[] = [
  { id: "normal", label: "Normal" },
  { id: "high", label: "High" },
  { id: "urgent", label: "Urgent" },
];

export interface WorkCheck {
  id: string;
  label: string;
  done: boolean;
}

export interface WorkEvent {
  at: string;
  message: string;
}

export interface WorkItem {
  id: string;
  title: string;
  industry: IndustryId;
  market: ResearchCountry;
  service: string;
  ownerLabel: string;
  priority: WorkPriority;
  status: WorkStatus;
  dueAt: string | null;
  notes: string;
  checks: WorkCheck[];
  reviewNote: string;
  linkedAnswers: ResearchAnswer[];
  createdAt: string;
  updatedAt: string;
  events: WorkEvent[];
}

export interface WorkItemInput {
  title: string;
  industry: IndustryId;
  market: ResearchCountry;
  service: string;
  ownerLabel: string;
  priority: WorkPriority;
  dueAt: string | null;
  notes: string;
  checkLabels: string[];
}

const MAX_EVENTS = 100;
const MAX_LINKED_ANSWERS = 3;
const WORK_STATUS_IDS = new Set<WorkStatus>(WORK_STATUSES.map(item => item.id));
const WORK_PRIORITY_IDS = new Set<WorkPriority>(
  WORK_PRIORITIES.map(item => item.id)
);
const RESEARCH_COUNTRIES = new Set<ResearchCountry>(["BOTH", "US", "IN"]);
const ISO_DATE =
  /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(Z|[+-]\d{2}:\d{2})?)?$/;

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function fail(message: string): never {
  throw new Error(message);
}

function assertString(
  value: unknown,
  name: string,
  min: number,
  max: number
): string {
  if (typeof value !== "string") fail(`${name} must be a string.`);
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max) {
    fail(`${name} must be between ${min} and ${max} characters.`);
  }
  return trimmed;
}

function assertOptionalString(
  value: unknown,
  name: string,
  max: number
): string {
  if (typeof value !== "string") fail(`${name} must be a string.`);
  const trimmed = value.trim();
  if (trimmed.length > max) fail(`${name} must be at most ${max} characters.`);
  return trimmed;
}

function isIsoDate(value: string): boolean {
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = match[4] === undefined ? 0 : Number(match[4]);
  const minute = match[5] === undefined ? 0 : Number(match[5]);
  const second = match[6] === undefined ? 0 : Number(match[6]);
  const offset = match[8];
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth) return false;
  if (hour > 23 || minute > 59 || second > 59) return false;
  if (
    offset &&
    (Number(offset.slice(1, 3)) > 23 || Number(offset.slice(4)) > 59)
  ) {
    return false;
  }
  return Number.isFinite(Date.parse(value));
}

function assertDate(value: unknown, name: string): string {
  if (typeof value !== "string" || !isIsoDate(value)) {
    fail(`${name} must be a valid ISO date.`);
  }
  return value;
}

function assertDueDate(value: unknown): string | null {
  if (value === null) return null;
  return assertDate(value, "dueAt");
}

function assertEnum<T>(value: unknown, name: string, values: Set<T>): T {
  if (!values.has(value as T)) fail(`${name} is invalid.`);
  return value as T;
}

function containsObviousSensitivePattern(value: string): boolean {
  if (hasObviousAccountIdentifier(value)) return true;
  return [
    /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i,
    /\b\d{3}-\d{2}-\d{4}\b/,
    /\b(?:ssn|social security)(?:\s+number)?\s*[:#-]?\s*\d{3}[- ]\d{2}[- ]\d{4}\b/i,
    /\b(?:mrn|medical record(?:\s+number)?|patient\s+(?:id|record|number))\b\s*[:#-]?\s*[A-Z0-9][A-Z0-9-]{2,}\b/i,
    /\b(?:patient|member|customer|client)\s+(?:id|record|number)\b/i,
    /\b(?:phone|mobile|telephone)\s*[:#-]?\s*\+?\d[\d .()-]{6,}\d\b/i,
  ].some(pattern => pattern.test(value));
}

function assertPublicText(values: string[]): void {
  if (values.some(containsObviousSensitivePattern)) {
    fail(
      "Public planning fields cannot include obvious personal identifiers, emails, or patient-record patterns."
    );
  }
}

function assertChecks(checkLabels: unknown): WorkCheck[] {
  if (
    !Array.isArray(checkLabels) ||
    checkLabels.length < 1 ||
    checkLabels.length > 8
  ) {
    fail("checkLabels must contain between 1 and 8 checks.");
  }
  const seen = new Set<string>();
  return checkLabels.map((label, index) => {
    const normalized = assertString(label, `checkLabels[${index}]`, 3, 160);
    const key = normalized.toLocaleLowerCase();
    if (seen.has(key)) fail("checkLabels must be unique.");
    seen.add(key);
    return { id: `check-${index + 1}`, label: normalized, done: false };
  });
}

function assertNow(now: string): string {
  return assertDate(now, "now");
}

function assertNotDone(item: WorkItem, action: string): void {
  if (item.status === "done") {
    fail(`Cannot ${action} a done work item; reopen it first.`);
  }
}

function appendEvent(item: WorkItem, at: string, message: string): void {
  item.events = [...item.events, { at, message }].slice(-MAX_EVENTS);
  item.updatedAt = at;
}

function allChecksDone(item: WorkItem): boolean {
  return item.checks.length > 0 && item.checks.every(check => check.done);
}

function statusLabel(status: WorkStatus): string {
  return WORK_STATUSES.find(item => item.id === status)?.label ?? status;
}

export function createWorkItem(
  input: WorkItemInput,
  id: string,
  now: string
): WorkItem {
  const createdAt = assertNow(now);
  if (typeof id !== "string" || !id.trim())
    fail("id must be a nonblank string.");
  const title = assertString(input.title, "title", 10, 140);
  const service = assertString(input.service, "service", 1, 120);
  const ownerLabel = assertOptionalString(input.ownerLabel, "ownerLabel", 80);
  const notes = assertOptionalString(input.notes, "notes", 2000);
  if (!isIndustryId(input.industry)) fail("industry is invalid.");
  const market = assertEnum(input.market, "market", RESEARCH_COUNTRIES);
  const priority = assertEnum(input.priority, "priority", WORK_PRIORITY_IDS);
  const dueAt = assertDueDate(input.dueAt);
  const checks = assertChecks(input.checkLabels);
  assertPublicText([
    title,
    service,
    ownerLabel,
    notes,
    ...checks.map(check => check.label),
  ]);

  return {
    id: id.trim(),
    title,
    industry: input.industry,
    market,
    service,
    ownerLabel,
    priority,
    status: "queued",
    dueAt,
    notes,
    checks,
    reviewNote: "",
    linkedAnswers: [],
    createdAt,
    updatedAt: createdAt,
    events: [{ at: createdAt, message: "Work item created" }],
  };
}

export function updateWorkItem(
  item: WorkItem,
  patch: Partial<
    Pick<WorkItem, "title" | "ownerLabel" | "priority" | "dueAt" | "notes">
  >,
  now: string
): WorkItem {
  const updatedAt = assertNow(now);
  assertNotDone(item, "edit");
  const next = clone(item);
  const values = {
    title:
      patch.title === undefined
        ? next.title
        : assertString(patch.title, "title", 10, 140),
    ownerLabel:
      patch.ownerLabel === undefined
        ? next.ownerLabel
        : assertOptionalString(patch.ownerLabel, "ownerLabel", 80),
    priority:
      patch.priority === undefined
        ? next.priority
        : assertEnum(patch.priority, "priority", WORK_PRIORITY_IDS),
    dueAt: patch.dueAt === undefined ? next.dueAt : assertDueDate(patch.dueAt),
    notes:
      patch.notes === undefined
        ? next.notes
        : assertOptionalString(patch.notes, "notes", 2000),
  };
  assertPublicText([values.title, values.ownerLabel, values.notes]);
  Object.assign(next, values);
  if (Object.keys(patch).length > 0) next.reviewNote = "";
  appendEvent(next, updatedAt, "Work item updated");
  return next;
}

export function transitionWorkItem(
  item: WorkItem,
  nextStatus: WorkStatus,
  now: string
): WorkItem {
  const at = assertNow(now);
  assertEnum(nextStatus, "status", WORK_STATUS_IDS);
  if (item.status === "done" && nextStatus !== "in-progress") {
    fail(`Cannot transition from done to ${nextStatus}.`);
  }
  const allowed: Record<WorkStatus, WorkStatus[]> = {
    queued: ["in-progress"],
    "in-progress": ["queued", "in-review"],
    "in-review": ["in-progress", "done"],
    done: ["in-progress"],
  };
  if (!allowed[item.status].includes(nextStatus)) {
    fail(`Cannot transition from ${item.status} to ${nextStatus}.`);
  }
  if (nextStatus === "done") {
    if (!allChecksDone(item))
      fail("All checks must be complete before marking done.");
    if (item.reviewNote.trim().length < 10) {
      fail("A substantive review note is required before marking done.");
    }
  }
  const next = clone(item);
  next.status = nextStatus;
  if (nextStatus === "in-progress" && item.status === "in-review")
    next.reviewNote = "";
  if (nextStatus === "in-progress" && item.status === "done") {
    next.checks = next.checks.map(check => ({ ...check, done: false }));
    next.reviewNote = "";
  }
  appendEvent(next, at, `Status changed to ${statusLabel(nextStatus)}`);
  return next;
}

export function toggleWorkCheck(
  item: WorkItem,
  checkId: string,
  now: string
): WorkItem {
  const at = assertNow(now);
  assertNotDone(item, "change a check on");
  if (typeof checkId !== "string" || !checkId.trim())
    fail("checkId must be a nonblank string.");
  const next = clone(item);
  const check = next.checks.find(candidate => candidate.id === checkId);
  if (!check) fail(`Check ${checkId} was not found.`);
  check.done = !check.done;
  next.reviewNote = "";
  appendEvent(
    next,
    at,
    `Checklist item ${check.done ? "completed" : "reopened"}: ${check.label}`
  );
  return next;
}

export function recordWorkReview(
  item: WorkItem,
  note: string,
  now: string
): WorkItem {
  const at = assertNow(now);
  assertNotDone(item, "review");
  if (item.status !== "in-review")
    fail("A work item must be in review before recording a review note.");
  if (!allChecksDone(item))
    fail("All checks must be complete before recording a review note.");
  const reviewNote = assertString(note, "review note", 10, 2000);
  assertPublicText([reviewNote]);
  const next = clone(item);
  next.reviewNote = reviewNote;
  appendEvent(next, at, "Review note recorded");
  return next;
}

export function attachWorkEvidence(
  item: WorkItem,
  answer: ResearchAnswer,
  now: string
): WorkItem {
  const at = assertNow(now);
  assertNotDone(item, "attach evidence to");
  if (answer.status !== "verified-excerpts" || answer.evidence.length === 0) {
    fail(
      "Only verified-excerpts answers with nonempty verified evidence can be attached."
    );
  }
  if (item.linkedAnswers.some(linked => linked.id === answer.id)) {
    fail("This research answer is already attached.");
  }
  if (item.linkedAnswers.length >= MAX_LINKED_ANSWERS) {
    fail("A work item can have at most 3 linked research answers.");
  }
  const next = clone(item);
  next.reviewNote = "";
  next.linkedAnswers.push(clone(answer));
  appendEvent(next, at, `Verified research evidence attached: ${answer.id}`);
  return next;
}

type WorkFilters = {
  query: string;
  industry: "ALL" | IndustryId;
  status: "ALL" | WorkStatus;
  priority: "ALL" | WorkPriority;
};

export function filterWorkItems(
  items: WorkItem[],
  filters: WorkFilters
): WorkItem[] {
  if (typeof filters.query !== "string") fail("query must be a string.");
  if (filters.industry !== "ALL" && !isIndustryId(filters.industry))
    fail("industry filter is invalid.");
  if (filters.status !== "ALL")
    assertEnum(filters.status, "status filter", WORK_STATUS_IDS);
  if (filters.priority !== "ALL")
    assertEnum(filters.priority, "priority filter", WORK_PRIORITY_IDS);
  const query = filters.query.trim().toLocaleLowerCase();
  return items.filter(item => {
    const searchable = [
      item.title,
      item.service,
      item.ownerLabel,
      item.notes,
      item.reviewNote,
      item.industry,
      item.market,
      ...item.checks.map(check => check.label),
    ]
      .join("\n")
      .toLocaleLowerCase();
    return (
      (!query || searchable.includes(query)) &&
      (filters.industry === "ALL" || item.industry === filters.industry) &&
      (filters.status === "ALL" || item.status === filters.status) &&
      (filters.priority === "ALL" || item.priority === filters.priority)
    );
  });
}

export function workCounts(
  items: WorkItem[],
  now: string
): {
  total: number;
  open: number;
  inReview: number;
  overdue: number;
  done: number;
} {
  const at = assertNow(now);
  const nowMs = Date.parse(at);
  return {
    total: items.length,
    open: items.filter(item => item.status !== "done").length,
    inReview: items.filter(item => item.status === "in-review").length,
    overdue: items.filter(
      item =>
        item.status !== "done" &&
        item.dueAt !== null &&
        Date.parse(item.dueAt) < nowMs
    ).length,
    done: items.filter(item => item.status === "done").length,
  };
}

export function workAsJson(items: WorkItem[], now: string): string {
  const exportedAt = assertNow(now);
  return JSON.stringify(
    {
      version: 1,
      kind: "careops-planning-export",
      exportedAt,
      notice:
        "Local non-sensitive planning only; not a verified production audit or backup.",
      items: clone(items).map(item => ({
        ...item,
        linkedAnswers: item.linkedAnswers.map(researchAnswerForExport),
      })),
    },
    null,
    2
  );
}
