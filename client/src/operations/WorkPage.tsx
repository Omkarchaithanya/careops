import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  CircleAlert,
  Download,
  Filter,
  History,
  ListChecks,
  Plus,
  Search,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { ResearchAnswer } from "@shared/research";
import { INDUSTRIES, industryLabel } from "@shared/industries";
import type { IndustryId } from "@shared/industries";
import type { PlanningAction } from "@shared/planning-contract";
import type {
  WorkItem,
  WorkItemInput,
  WorkPriority,
  WorkStatus,
} from "@shared/planning";
import { downloadData } from "../research/EvidenceView";
import {
  WORK_PRIORITIES,
  WORK_STATUSES,
  filterWorkItems,
  workAsJson,
  workCounts,
} from "./operations-core";
import { WorkCreateForm } from "./WorkCreateForm";
import type { WorkCreateDraft } from "./WorkCreateForm";
import { WorkTaskDetails } from "./WorkTaskDetails";
import type { WorkDetailDraft } from "./WorkTaskDetails";
import type { ServicePack } from "./service-packs";
import "./work.css";

type WorkPageProps = {
  aggregate: { revision: number; items: WorkItem[] } | null;
  loading: boolean;
  error: string | null;
  pending: boolean;
  signedIn: boolean;
  onCommand: (
    action: PlanningAction
  ) => Promise<{ revision: number; items: WorkItem[] }>;
  onRetry: () => void;
  history: ResearchAnswer[];
  packs: ServicePack[];
  createIntent: {
    industry: IndustryId;
    service: string;
    checkLabels: string[];
  } | null;
  onIntentConsumed: () => void;
};

type FilterState = {
  query: string;
  industry: "ALL" | IndustryId;
  status: "ALL" | WorkStatus;
};

const emptyDraft = (packs: ServicePack[]): WorkCreateDraft => {
  const first = packs[0];
  return {
    title: "",
    industry: first?.industry ?? INDUSTRIES[0]?.id,
    market: "BOTH",
    service: first?.service ?? "",
    ownerLabel: "",
    priority: "normal",
    dueAt: "",
    notes: "",
    checkLabels: first?.checks ?? [],
  };
};

function nowIso() {
  return new Date().toISOString();
}

function formatWhen(value: string | null) {
  if (!value) return "No target date";
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return "Invalid target date";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function dateInputValue(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return "";
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function statusLabel(id: WorkStatus) {
  return WORK_STATUSES.find(status => status.id === id)?.label ?? id;
}

function priorityLabel(id: WorkPriority) {
  return WORK_PRIORITIES.find(priority => priority.id === id)?.label ?? id;
}

function isVerified(answer: ResearchAnswer) {
  return (
    answer.status === "verified-excerpts" &&
    answer.evidence.length > 0 &&
    answer.snapshotProvenance !== "historical-import-unverified"
  );
}

function isDue(item: WorkItem, clock: string) {
  return Boolean(
    item.dueAt &&
      item.status !== "done" &&
      new Date(item.dueAt) < new Date(clock)
  );
}

export default function WorkPage({
  aggregate: serverAggregate,
  loading,
  error: queryError,
  pending,
  signedIn,
  onCommand,
  onRetry,
  history,
  packs,
  createIntent,
  onIntentConsumed,
}: WorkPageProps) {
  const [filters, setFilters] = useState<FilterState>({
    query: "",
    industry: "ALL",
    status: "ALL",
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [draft, setDraft] = useState<WorkCreateDraft>(() => emptyDraft(packs));
  const [detailDraft, setDetailDraft] = useState<WorkDetailDraft | null>(null);
  const [reviewDraft, setReviewDraft] = useState("");
  const [error, setError] = useState("");
  const [clock, setClock] = useState(() => nowIso());
  const titleRef = useRef<HTMLInputElement>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const createCommitRef = useRef(false);
  const commandInFlightRef = useRef(false);
  const aggregate =
    signedIn && !loading && !queryError ? serverAggregate : null;
  const items = aggregate?.items ?? [];

  const selectedItem = useMemo(
    () => items.find(item => item.id === selectedId) ?? null,
    [items, selectedId]
  );
  const visibleItems = useMemo(
    () => filterWorkItems(items, { ...filters, priority: "ALL" }),
    [filters, items]
  );
  const counts = useMemo(() => workCounts(items, clock), [clock, items]);
  const selectedOutsideFilters = Boolean(
    selectedItem && !visibleItems.some(item => item.id === selectedItem.id)
  );
  const currentPack = useMemo(
    () =>
      packs.find(
        pack =>
          pack.industry === draft.industry && pack.service === draft.service
      ) ?? null,
    [draft.industry, draft.service, packs]
  );
  const availablePacks = useMemo(
    () => packs.filter(pack => pack.industry === draft.industry),
    [draft.industry, packs]
  );
  const eligibleAnswers = useMemo(
    () => history.filter(answer => isVerified(answer)),
    [history]
  );
  const allChecksDone = Boolean(
    selectedItem?.checks.length &&
      selectedItem.checks.every(check => check.done)
  );
  const isLocked = selectedItem?.status === "done";
  const focusCreateTitle = () => {
    window.setTimeout(() => titleRef.current?.focus(), 0);
  };

  useEffect(() => {
    const timer = window.setInterval(() => setClock(nowIso()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!createIntent) return;
    createCommitRef.current = false;
    setDraft(() => {
      const pack = packs.find(
        candidate =>
          candidate.industry === createIntent.industry &&
          candidate.service === createIntent.service
      );
      const fresh = emptyDraft(packs);
      return {
        ...fresh,
        industry: createIntent.industry,
        service: createIntent.service,
        checkLabels: createIntent.checkLabels.length
          ? createIntent.checkLabels
          : (pack?.checks ?? fresh.checkLabels),
      };
    });
    setCreateOpen(true);
    focusCreateTitle();
    onIntentConsumed();
  }, [createIntent, onIntentConsumed, packs]);
  useEffect(() => {
    setDetailDraft(
      selectedItem
        ? {
            title: selectedItem.title,
            ownerLabel: selectedItem.ownerLabel,
            priority: selectedItem.priority,
            dueAt: dateInputValue(selectedItem.dueAt),
            notes: selectedItem.notes,
          }
        : null
    );
    setReviewDraft("");
  }, [selectedItem?.id, selectedItem?.updatedAt]);

  const showError = (cause: unknown, fallback: string) => {
    const message = cause instanceof Error ? cause.message : fallback;
    setError(message);
    toast.error(message);
  };
  const dispatchCommand = async (action: PlanningAction): Promise<boolean> => {
    if (pending || commandInFlightRef.current) return false;
    commandInFlightRef.current = true;
    try {
      setError("");
      await onCommand(action);
      return true;
    } catch (cause) {
      showError(cause, "That work item could not be updated.");
      return false;
    } finally {
      commandInFlightRef.current = false;
    }
  };
  const runItemAction = async (action: PlanningAction): Promise<boolean> => {
    if (!selectedItem) return false;
    return dispatchCommand(action);
  };
  const openCreate = () => {
    createCommitRef.current = false;
    setError("");
    setCreateOpen(true);
    focusCreateTitle();
  };
  const resetTemplateFields = () => {
    const fresh = emptyDraft(packs);
    setDraft(current => ({
      ...current,
      industry: fresh.industry,
      service: fresh.service,
      checkLabels: fresh.checkLabels,
    }));
  };
  const updateIndustry = (industry: IndustryId) => {
    const nextPack = packs.find(pack => pack.industry === industry);
    setDraft(current => ({
      ...current,
      industry,
      service: nextPack?.service ?? "",
      checkLabels: nextPack?.checks ?? [],
    }));
  };
  const submitCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (createCommitRef.current || pending || commandInFlightRef.current)
      return;
    if (!signedIn) {
      setError("Sign in with Manus before creating a planning task.");
      return;
    }
    if (!aggregate) {
      setError("The planning queue is still loading. Retry when it is ready.");
      return;
    }
    if (items.length >= 40) {
      setError(
        "This durable queue holds at most 40 tasks, including completed tasks. Refreshing does not reset it."
      );
      return;
    }
    try {
      setError("");
      const input: WorkItemInput = {
        ...draft,
        title: draft.title.trim(),
        ownerLabel: draft.ownerLabel.trim(),
        notes: draft.notes.trim(),
        dueAt: draft.dueAt ? new Date(draft.dueAt).toISOString() : null,
      };
      createCommitRef.current = true;
      const next = await onCommand({ type: "create", input });
      const created = [...next.items]
        .reverse()
        .find(item => item.title === input.title);
      setSelectedId(created?.id ?? null);
      setCreateOpen(false);
      setDraft(emptyDraft(packs));
      toast.success("Planning task created");
    } catch (cause) {
      showError(cause, "Check the task details and try again.");
    } finally {
      createCommitRef.current = false;
    }
  };
  const saveDetails = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedItem || !detailDraft || isLocked) return;
    await runItemAction({
      type: "update",
      id: selectedItem.id,
      patch: {
        title: detailDraft.title.trim(),
        ownerLabel: detailDraft.ownerLabel.trim(),
        priority: detailDraft.priority,
        dueAt: detailDraft.dueAt
          ? new Date(detailDraft.dueAt).toISOString()
          : null,
        notes: detailDraft.notes.trim(),
      },
    });
  };
  const submitReview = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedItem || selectedItem.status !== "in-review") return;
    const saved = await runItemAction({
      type: "review",
      id: selectedItem.id,
      note: reviewDraft.trim(),
    });
    if (saved) setReviewDraft("");
  };
  const exportAll = () => {
    if (!signedIn || !aggregate || pending) return;
    try {
      downloadData(
        workAsJson(items, nowIso()),
        "careops-work.json",
        "application/json;charset=utf-8"
      );
    } catch (cause) {
      showError(cause, "The work export could not be prepared.");
    }
  };
  const importFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      showError(
        new Error("Choose a version 1 JSON export no larger than 2 MiB."),
        "The import file is too large."
      );
      return;
    }
    if (
      file.type &&
      !["application/json", "text/json", "text/plain"].includes(file.type) &&
      !file.name.toLowerCase().endsWith(".json")
    ) {
      showError(
        new Error("Choose a JSON or text export file."),
        "Unsupported import file type."
      );
      return;
    }
    try {
      const json = await file.text();
      const imported = await dispatchCommand({ type: "import", json });
      if (imported) toast.success("Planning export imported");
    } catch (cause) {
      showError(cause, "The planning export could not be imported.");
    }
  };
  const resetFilters = () =>
    setFilters({ query: "", industry: "ALL", status: "ALL" });
  const displayedError = error || queryError;

  return (
    <div className="work-page">
      <header className="work-heading">
        <div>
          <span className="eyeline">
            <span className="eyeline-dot" /> PLANNING QUEUE
          </span>
          <h1>
            Turn public evidence into <span>clear next work.</span>
          </h1>
          <p>
            Plan BPO service work in this tab. Nothing here activates healthcare
            operations or stores client records.
          </p>
        </div>
        <div className="work-heading-actions">
          <button
            type="button"
            className="secondary-button work-button"
            onClick={exportAll}
            disabled={!signedIn || !aggregate || !items.length || pending}
          >
            <Download size={16} aria-hidden="true" /> Export JSON
          </button>
          <input
            ref={importRef}
            type="file"
            accept="application/json,text/json,text/plain,.json"
            hidden
            onChange={importFile}
          />
          <button
            type="button"
            className="secondary-button work-button"
            onClick={() => importRef.current?.click()}
            disabled={!signedIn || !aggregate || pending}
          >
            <Upload size={16} aria-hidden="true" /> Import JSON
          </button>
          <button
            type="button"
            className="primary-button work-button"
            onClick={openCreate}
            disabled={!signedIn || !aggregate || items.length >= 40 || pending}
          >
            <Plus size={17} aria-hidden="true" /> New planning task
          </button>
        </div>
      </header>

      <div className="work-memory-note" role="note">
        <ShieldCheck size={17} aria-hidden="true" />
        <span>
          <strong>Signed-in planning workspace.</strong> Tasks are stored for
          your authenticated owner scope. Owners are labels, not verified users;
          due dates are your targets, not contractual SLAs.
        </span>
      </div>
      {!signedIn && (
        <div className="work-error" role="status">
          <CircleAlert size={17} aria-hidden="true" />
          <span>Sign in with Manus to load and change the planning queue.</span>
        </div>
      )}
      {signedIn && loading && (
        <div className="work-memory-note" role="status" aria-live="polite">
          Loading your planning queue. No local fallback is being shown.
        </div>
      )}
      {signedIn && displayedError && (
        <div className="work-error" role="alert">
          <CircleAlert size={17} aria-hidden="true" />
          <span>{displayedError}</span>
          {queryError && (
            <button type="button" className="text-button" onClick={onRetry}>
              Retry
            </button>
          )}
          <button
            type="button"
            className="icon-button"
            aria-label="Dismiss error"
            onClick={() => setError("")}
          >
            <X size={16} />
          </button>
        </div>
      )}

      <section className="work-counts" aria-label="Work queue counts">
        {[
          ["Total tasks", counts.total, "all"],
          ["Open", counts.open, "open"],
          ["In review", counts.inReview, "review"],
          ["Overdue", counts.overdue, "overdue"],
          ["Done", counts.done, "done"],
        ].map(([label, value, tone]) => (
          <div
            className={`work-count work-count-${tone}`}
            key={label as string}
          >
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </section>

      {createOpen && signedIn && aggregate && (
        <WorkCreateForm
          draft={draft}
          setDraft={setDraft}
          packs={packs}
          currentPack={currentPack}
          availablePacks={availablePacks}
          titleRef={titleRef}
          onClose={() => setCreateOpen(false)}
          onSubmit={submitCreate}
          onResetTemplateFields={resetTemplateFields}
          onIndustryChange={updateIndustry}
        />
      )}

      <section className="work-layout">
        <div className="work-queue-column">
          <div className="work-toolbar">
            <label className="work-search">
              <Search size={16} aria-hidden="true" />
              <span className="sr-only">Search work</span>
              <input
                type="search"
                value={filters.query}
                onChange={event =>
                  setFilters(current => ({
                    ...current,
                    query: event.target.value,
                  }))
                }
                placeholder="Search titles, services, owners"
              />
            </label>
            <label className="work-select">
              <Filter size={15} aria-hidden="true" />
              <span className="sr-only">Industry filter</span>
              <select
                value={filters.industry}
                onChange={event =>
                  setFilters(current => ({
                    ...current,
                    industry: event.target.value as FilterState["industry"],
                  }))
                }
              >
                <option value="ALL">All industries</option>
                {INDUSTRIES.map(industry => (
                  <option value={industry.id} key={industry.id}>
                    {industry.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="work-select">
              <span className="sr-only">Status filter</span>
              <select
                value={filters.status}
                onChange={event =>
                  setFilters(current => ({
                    ...current,
                    status: event.target.value as FilterState["status"],
                  }))
                }
              >
                <option value="ALL">All statuses</option>
                {WORK_STATUSES.map(status => (
                  <option value={status.id} key={status.id}>
                    {status.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {selectedOutsideFilters && (
            <div className="work-outside-filter" role="status">
              Selected task is outside these filters.
              <button
                type="button"
                className="text-button"
                onClick={resetFilters}
              >
                Show it
              </button>
            </div>
          )}
          <div className="queue-header">
            <div>
              <span className="eyeline">YOUR QUEUE</span>
              <h2>
                {visibleItems.length} task
                {visibleItems.length === 1 ? "" : "s"}
              </h2>
            </div>
            <span className="muted">{items.length} stored tasks</span>
          </div>
          {!aggregate ? (
            <div className="work-empty">
              <ListChecks size={28} aria-hidden="true" />
              <h3>
                {signedIn
                  ? "Planning queue unavailable"
                  : "Sign in to view planning"}
              </h3>
              <p>
                {signedIn
                  ? "The server has not returned an aggregate yet. Retry instead of using a memory-only queue."
                  : "Your planning records are scoped to an authenticated Manus session."}
              </p>
              {signedIn && (
                <button
                  type="button"
                  className="secondary-button work-button"
                  onClick={onRetry}
                >
                  Retry queue
                </button>
              )}
            </div>
          ) : items.length === 0 ? (
            <div className="work-empty">
              <ListChecks size={28} aria-hidden="true" />
              <h3>No planning tasks yet</h3>
              <p>
                Create a task when you have a specific public, non-sensitive
                piece of work to plan. Counts stay at zero until you do.
              </p>
              <button
                type="button"
                className="primary-button work-button"
                onClick={openCreate}
              >
                <Plus size={16} /> Create the first task
              </button>
            </div>
          ) : visibleItems.length === 0 ? (
            <div className="work-empty">
              <Search size={26} aria-hidden="true" />
              <h3>No tasks match these filters</h3>
              <p>
                Broaden the search or reset the industry and status filters.
              </p>
              <button
                type="button"
                className="secondary-button work-button"
                onClick={resetFilters}
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="work-list" aria-label="Planning tasks">
              {visibleItems.map(item => (
                <button
                  type="button"
                  key={item.id}
                  className={`work-row${
                    selectedItem?.id === item.id ? " is-selected" : ""
                  }`}
                  onClick={() => setSelectedId(item.id)}
                >
                  <span
                    className={`work-row-marker work-marker-${item.status}`}
                    aria-hidden="true"
                  />
                  <span className="work-row-main">
                    <strong>{item.title}</strong>
                    <span>
                      {industryLabel(item.industry)} · {item.service}
                      {item.ownerLabel ? ` · ${item.ownerLabel}` : ""}
                    </span>
                    <small>
                      {item.checks.filter(check => check.done).length}/
                      {item.checks.length} checks · Updated{" "}
                      {formatWhen(item.updatedAt)}
                    </small>
                  </span>
                  <span className="work-row-meta">
                    <span className={`work-status work-status-${item.status}`}>
                      {statusLabel(item.status)}
                    </span>
                    <span
                      className={`work-priority work-priority-${item.priority}`}
                    >
                      {priorityLabel(item.priority)}
                    </span>
                    {isDue(item, clock) && (
                      <span className="overdue-label">Overdue</span>
                    )}
                  </span>
                  <span aria-hidden="true">›</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <aside
          className="work-detail-column"
          aria-label="Selected planning task"
        >
          {!selectedItem ? (
            <div className="work-detail-empty">
              <History size={25} aria-hidden="true" />
              <h2>Choose a task to inspect</h2>
              <p>
                The detail panel keeps the selected task visible while you
                refine the queue.
              </p>
            </div>
          ) : (
            <WorkTaskDetails
              selectedItem={selectedItem}
              detailDraft={detailDraft}
              setDetailDraft={setDetailDraft}
              reviewDraft={reviewDraft}
              setReviewDraft={setReviewDraft}
              eligibleAnswers={eligibleAnswers}
              allChecksDone={allChecksDone}
              isLocked={isLocked}
              onAction={runItemAction}
              onSaveDetails={saveDetails}
              onSubmitReview={submitReview}
              pending={pending}
            />
          )}
        </aside>
      </section>
    </div>
  );
}
