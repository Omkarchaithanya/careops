import ipaddr from "ipaddr.js";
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
  id?: string;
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
        "Non-sensitive planning copy; self-review is not independent approval. Not a certified audit or database backup.",
      items: clone(items).map(item => ({
        ...item,
        linkedAnswers: item.linkedAnswers.map(researchAnswerForExport),
      })),
    },
    null,
    2
  );
}


export const MAX_WORK_ITEMS = 40;
export const MAX_WORK_CHECKS = 8;
export const MAX_WORK_EVENTS = 100;
export const MAX_LINKED_RESEARCH_ANSWERS = 3;
export const MAX_PLANNING_JSON_BYTES = 2 * 1024 * 1024;
export const HISTORICAL_IMPORT_WARNING =
  "This historical snapshot was imported from a prior export; source matching was not independently verified.";

function jsonBytes(value: unknown): number {
  return new TextEncoder().encode(JSON.stringify(value)).byteLength;
}

function assertBoundedId(value: unknown, name: string): string {
  if (typeof value !== "string" || value.length < 1 || value.length > 96) {
    fail(`${name} must be a nonblank ID of at most 96 characters.`);
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) fail(`${name} contains control characters.`);
  return value;
}

function assertBoundedText(value: unknown, name: string, max: number): string {
  if (typeof value !== "string" || value.length > max) {
    fail(`${name} must be text of at most ${max} characters.`);
  }
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) {
    fail(`${name} contains control characters.`);
  }
  return value;
}

function assertPublicUrl(value: unknown, name: string): string {
  const raw = assertBoundedText(value, name, 2048);
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    fail(`${name} must be a valid public HTTPS URL.`);
  }
  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  const reservedHost = !hostname.includes(".") ||
    /(^|\.)(localhost|local|internal|test|invalid|example|onion)$/.test(hostname) ||
    hostname.endsWith(".example.com") ||
    ["example.com", "example.org", "example.net"].includes(hostname);
  const reservedAddress = ipaddr.isValid(hostname) && ipaddr.process(hostname).range() !== "unicast";
  if (parsed.protocol !== "https:" || parsed.username || parsed.password ||
      (parsed.port && parsed.port !== "443") || reservedHost || reservedAddress) {
    fail(`${name} must be a valid public HTTPS URL.`);
  }
  return raw;
}

function assertAnswer(
  answer: unknown,
  name: string,
  options: { strictPublicText?: boolean } = {}
): ResearchAnswer {
  if (!answer || typeof answer !== "object" || Array.isArray(answer))
    fail(`${name} must be a research answer object.`);
  const value = answer as Record<string, unknown>;
  const id = assertBoundedId(value.id, `${name}.id`);
  const question = assertBoundedText(value.question, `${name}.question`, 600);
  const country = assertEnum(value.country, `${name}.country`, RESEARCH_COUNTRIES);
  const status = assertEnum(
    value.status,
    `${name}.status`,
    new Set(["verified-excerpts", "no-verified-answer"] as const)
  );
  const mode = assertEnum(
    value.mode,
    `${name}.mode`,
    new Set(["live-search", "direct-source"] as const)
  );
  const searchedAt = assertDate(value.searchedAt, `${name}.searchedAt`);
  const completedAt = assertDate(value.completedAt, `${name}.completedAt`);
  const model = value.model === null ? null : assertBoundedText(value.model, `${name}.model`, 160);
  const promptVersion = assertBoundedText(value.promptVersion, `${name}.promptVersion`, 160);
  if (!Array.isArray(value.evidence) || value.evidence.length > 16)
    fail(`${name}.evidence must contain at most 16 entries.`);
  const evidenceIds = new Set<string>();
  const evidence = value.evidence.map((entry, index) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry))
      fail(`${name}.evidence[${index}] is invalid.`);
    const item = entry as Record<string, unknown>;
    const evidenceId = assertBoundedId(item.id, `${name}.evidence[${index}].id`);
    if (evidenceIds.has(evidenceId)) fail(`${name}.evidence IDs must be unique.`);
    evidenceIds.add(evidenceId);
    return {
      id: evidenceId,
      url: assertPublicUrl(item.url, `${name}.evidence[${index}].url`),
      title: assertBoundedText(item.title, `${name}.evidence[${index}].title`, 500),
      domain: assertBoundedText(item.domain, `${name}.evidence[${index}].domain`, 255),
      quote: assertBoundedText(item.quote, `${name}.evidence[${index}].quote`, 12000),
      context: assertBoundedText(item.context, `${name}.evidence[${index}].context`, 16000),
      retrievedAt: assertDate(item.retrievedAt, `${name}.evidence[${index}].retrievedAt`),
      contentHash: assertBoundedText(item.contentHash, `${name}.evidence[${index}].contentHash`, 256),
      sourceDate: item.sourceDate === null ? null : assertBoundedText(item.sourceDate, `${name}.evidence[${index}].sourceDate`, 100),
      verification: assertEnum(
        item.verification,
        `${name}.evidence[${index}].verification`,
        new Set(["exact-source-match", "direct-source-extract"] as const)
      ),
    };
  });
  if (status === "verified-excerpts" && evidence.length === 0)
    fail(`${name} verified-excerpts answers require evidence.`);
  if (!Array.isArray(value.rejectedSources) || value.rejectedSources.length > 16)
    fail(`${name}.rejectedSources must contain at most 16 entries.`);
  const rejectedSources = value.rejectedSources.map((entry, index) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry))
      fail(`${name}.rejectedSources[${index}] is invalid.`);
    const item = entry as Record<string, unknown>;
    return {
      // Rejected candidates are deliberately retained as bounded plain text;
      // unlike verified evidence, they are never rendered as source links.
      url: assertBoundedText(item.url, `${name}.rejectedSources[${index}].url`, 2048),
      reason: assertBoundedText(item.reason, `${name}.rejectedSources[${index}].reason`, 500),
    };
  });
  if (!Array.isArray(value.warnings) || value.warnings.length > 32)
    fail(`${name}.warnings must contain at most 32 entries.`);
  const warnings = value.warnings.map((warning, index) =>
    assertBoundedText(warning, `${name}.warnings[${index}]`, 1000)
  );
  const message = assertBoundedText(value.message, `${name}.message`, 2000);
  const industry = value.industry === undefined ? undefined : value.industry;
  if (industry !== undefined && !isIndustryId(industry)) fail(`${name}.industry is invalid.`);
  if (value.snapshotProvenance !== undefined && !["server-verified", "historical-import-unverified"].includes(value.snapshotProvenance as string)) {
    fail(`${name}.snapshotProvenance is invalid.`);
  }
  if (options.strictPublicText !== false) {
    assertPublicText([question, ...evidence.flatMap(item => [item.title, item.quote, item.context]), ...warnings, message]);
  }
  return {
    id,
    question,
    country,
    ...(industry === undefined ? {} : { industry: industry as IndustryId }),
    status,
    mode,
    searchedAt,
    completedAt,
    model,
    promptVersion,
    evidence,
    rejectedSources,
    warnings,
    message,
    ...(value.snapshotProvenance === undefined ? {} : { snapshotProvenance: value.snapshotProvenance as ResearchAnswer["snapshotProvenance"] }),
  };
}

function validateImportedItem(value: unknown, index: number, trustedStored = false): WorkItem {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(`items[${index}] must be an object.`);
  const raw = value as Record<string, unknown>;
  const id = assertBoundedId(raw.id, `items[${index}].id`);
  const title = assertString(raw.title, `items[${index}].title`, 10, 140);
  const service = assertString(raw.service, `items[${index}].service`, 1, 120);
  const ownerLabel = assertOptionalString(raw.ownerLabel, `items[${index}].ownerLabel`, 80);
  const notes = assertOptionalString(raw.notes, `items[${index}].notes`, 2000);
  if (!isIndustryId(raw.industry)) fail(`items[${index}].industry is invalid.`);
  const market = assertEnum(raw.market, `items[${index}].market`, RESEARCH_COUNTRIES);
  const priority = assertEnum(raw.priority, `items[${index}].priority`, WORK_PRIORITY_IDS);
  const status = assertEnum(raw.status, `items[${index}].status`, WORK_STATUS_IDS);
  const dueAt = raw.dueAt === null ? null : assertDate(raw.dueAt, `items[${index}].dueAt`);
  const reviewNote = assertOptionalString(raw.reviewNote, `items[${index}].reviewNote`, 2000);
  const createdAt = assertDate(raw.createdAt, `items[${index}].createdAt`);
  const updatedAt = assertDate(raw.updatedAt, `items[${index}].updatedAt`);
  if (!Array.isArray(raw.checks) || raw.checks.length < 1 || raw.checks.length > MAX_WORK_CHECKS)
    fail(`items[${index}].checks must contain between 1 and 8 checks.`);
  const checkIds = new Set<string>();
  const checkLabels = new Set<string>();
  const checks = raw.checks.map((entry, checkIndex) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) fail(`items[${index}].checks[${checkIndex}] is invalid.`);
    const check = entry as Record<string, unknown>;
    const checkId = assertBoundedId(check.id, `items[${index}].checks[${checkIndex}].id`);
    if (checkIds.has(checkId)) fail(`items[${index}].checks IDs must be unique.`);
    checkIds.add(checkId);
    const label = assertString(check.label, `items[${index}].checks[${checkIndex}].label`, 3, 160);
    const labelKey = label.toLocaleLowerCase();
    if (checkLabels.has(labelKey)) fail(`items[${index}].check labels must be unique.`);
    checkLabels.add(labelKey);
    if (typeof check.done !== "boolean") fail(`items[${index}].checks[${checkIndex}].done is invalid.`);
    return { id: checkId, label, done: check.done };
  });
  if (!Array.isArray(raw.events) || raw.events.length > MAX_WORK_EVENTS)
    fail(`items[${index}].events must contain at most 100 entries.`);
  const eventIds = new Set<string>();
  const events = raw.events.map((entry, eventIndex) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) fail(`items[${index}].events[${eventIndex}] is invalid.`);
    const event = entry as Record<string, unknown>;
    const eventId = event.id === undefined ? undefined : assertBoundedId(event.id, `items[${index}].events[${eventIndex}].id`);
    if (eventId && eventIds.has(eventId)) fail(`items[${index}].event IDs must be unique.`);
    if (eventId) eventIds.add(eventId);
    return {
      ...(eventId === undefined ? {} : { id: eventId }),
      at: assertDate(event.at, `items[${index}].events[${eventIndex}].at`),
      message: assertBoundedText(event.message, `items[${index}].events[${eventIndex}].message`, 500),
    };
  });
  if (!Array.isArray(raw.linkedAnswers) || raw.linkedAnswers.length > MAX_LINKED_RESEARCH_ANSWERS)
    fail(`items[${index}].linkedAnswers must contain at most 3 answers.`);
  const answerIds = new Set<string>();
  const linkedAnswers = raw.linkedAnswers.map((answer, answerIndex) => {
    // Only the DB read path may trust the provenance assigned by the server.
    // A historical file's claimed server label never bypasses import validation.
    const serverSnapshot = trustedStored && (answer as ResearchAnswer | null)?.snapshotProvenance === "server-verified";
    const normalized = assertAnswer(answer, `items[${index}].linkedAnswers[${answerIndex}]`, { strictPublicText: !serverSnapshot });
    if (normalized.status !== "verified-excerpts" || normalized.evidence.length === 0)
      fail("Linked research snapshots require nonempty verified-excerpts evidence.");
    if (answerIds.has(normalized.id)) fail(`items[${index}].linkedAnswers IDs must be unique.`);
    answerIds.add(normalized.id);
    return normalized;
  });
  assertPublicText([title, service, ownerLabel, notes, reviewNote, ...checks.map(check => check.label), ...events.map(event => event.message)]);
  if (reviewNote && (!["in-review", "done"].includes(status) || !checks.every(check => check.done) || reviewNote.trim().length < 10))
    fail(`items[${index}] review requires review status, complete checks and a substantive note.`);
  if (status === "done" && (!checks.every(check => check.done) || reviewNote.trim().length < 10))
    fail(`items[${index}] done status requires all checks and a substantive review note.`);
  return {
    id,
    title,
    industry: raw.industry as IndustryId,
    market,
    service,
    ownerLabel,
    priority,
    status,
    dueAt,
    notes,
    checks,
    reviewNote,
    linkedAnswers,
    createdAt,
    updatedAt,
    events,
  };
}

function normalizeHistoricalItem(item: WorkItem): WorkItem {
  const next = clone(item);
  next.linkedAnswers = next.linkedAnswers.map(answer => ({
    ...answer,
    snapshotProvenance: "historical-import-unverified",
    warnings: answer.warnings.includes(HISTORICAL_IMPORT_WARNING)
      ? answer.warnings
      : [...answer.warnings, HISTORICAL_IMPORT_WARNING],
  }));
  return next;
}

export function assertPlanningAggregate(items: WorkItem[]): WorkItem[] {
  if (!Array.isArray(items) || items.length > MAX_WORK_ITEMS)
    fail("A planning workspace can contain at most 40 work items.");
  const ids = new Set<string>();
  const normalized = items.map((item, index) => {
    if (ids.has(item.id)) fail(`Work item IDs must be unique; duplicate at ${index}.`);
    ids.add(item.id);
    return clone(item);
  });
  if (jsonBytes(normalized) > MAX_PLANNING_JSON_BYTES)
    fail("The planning aggregate exceeds the 2 MiB JSON bound.");
  return normalized;
}

export function parsePlanningImport(json: string): WorkItem[] {
  if (typeof json !== "string" || new TextEncoder().encode(json).byteLength > MAX_PLANNING_JSON_BYTES)
    fail("Planning import exceeds the 2 MiB JSON bound.");
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    fail("Planning import must be valid JSON.");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) fail("Planning import envelope is invalid.");
  const envelope = parsed as Record<string, unknown>;
  if (envelope.version !== 1 || envelope.kind !== "careops-planning-export") fail("Only version 1 CareOps planning exports are supported.");
  assertDate(envelope.exportedAt, "exportedAt");
  assertBoundedText(envelope.notice, "notice", 1000);
  if (!Array.isArray(envelope.items)) fail("Planning import items must be an array.");
  const ids = new Set<string>();
  const imported = envelope.items.map((item, index) => {
    const normalized = normalizeHistoricalItem(validateImportedItem(item, index));
    if (ids.has(normalized.id)) fail("Planning import work item IDs must be unique.");
    ids.add(normalized.id);
    return normalized;
  });
  assertPlanningAggregate(imported);
  return imported;
}

function canonicalJson(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalJson);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, entry]) => [key, canonicalJson(entry)])
    );
  }
  return value;
}

function semanticallyEqual(left: unknown, right: unknown): boolean {
  return JSON.stringify(canonicalJson(left)) === JSON.stringify(canonicalJson(right));
}

export function mergePlanningImport(existing: WorkItem[], imported: WorkItem[]): { items: WorkItem[]; changed: boolean } {
  const current = assertPlanningAggregate(existing);
  const incoming = assertPlanningAggregate(imported).map(normalizeHistoricalItem);
  const byId = new Map(current.map(item => [item.id, item]));
  let changed = false;
  for (const item of incoming) {
    const previous = byId.get(item.id);
    if (!previous) {
      byId.set(item.id, item);
      changed = true;
    } else if (!semanticallyEqual(previous, item)) {
      fail(`Imported work item ${item.id} conflicts with an existing record.`);
    }
  }
  const items = [...byId.values()];
  assertPlanningAggregate(items);
  return { items, changed };
}

export function validatePlanningItems(value: unknown): WorkItem[] {
  if (!Array.isArray(value)) fail("Planning aggregate items must be an array.");
  return assertPlanningAggregate(value.map((item, index) => validateImportedItem(item, index, true)));
}

export function validateResearchAnswer(value: unknown): ResearchAnswer {
  return assertAnswer(value, "research answer", { strictPublicText: false });
}
