import type { Dispatch, FormEvent, SetStateAction } from "react";
import {
  Check,
  CircleAlert,
  FileJson,
  LockKeyhole,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
} from "lucide-react";
import type { ResearchAnswer } from "@shared/research";
import { industryLabel } from "@shared/industries";
import type { PlanningAction } from "@shared/planning-contract";
import type {
  WorkItem,
  WorkPriority,
  WorkStatus,
  WorkCheck,
} from "@shared/planning";
import { AnswerView } from "../research/EvidenceView";
import { WORK_PRIORITIES, WORK_STATUSES } from "./operations-core";

export type WorkDetailDraft = Pick<
  WorkItem,
  "title" | "ownerLabel" | "priority" | "notes"
> & {
  dueAt: string;
};

export type WorkTaskDetailsProps = {
  selectedItem: WorkItem;
  detailDraft: WorkDetailDraft | null;
  setDetailDraft: Dispatch<SetStateAction<WorkDetailDraft | null>>;
  reviewDraft: string;
  setReviewDraft: Dispatch<SetStateAction<string>>;
  eligibleAnswers: ResearchAnswer[];
  allChecksDone: boolean;
  isLocked: boolean;
  onAction: (action: PlanningAction) => Promise<boolean>;
  onSaveDetails: (event: FormEvent<HTMLFormElement>) => void;
  onSubmitReview: (event: FormEvent<HTMLFormElement>) => void;
  pending: boolean;
};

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

function statusLabel(id: WorkStatus) {
  return WORK_STATUSES.find(status => status.id === id)?.label ?? id;
}

function priorityLabel(id: WorkPriority) {
  return WORK_PRIORITIES.find(priority => priority.id === id)?.label ?? id;
}

export function WorkTaskDetails({
  selectedItem,
  detailDraft,
  setDetailDraft,
  reviewDraft,
  setReviewDraft,
  eligibleAnswers,
  allChecksDone,
  isLocked,
  onAction,
  onSaveDetails,
  onSubmitReview,
  pending,
}: WorkTaskDetailsProps) {
  const latestReviewEvent = [...selectedItem.events]
    .reverse()
    .find(event => event.message === "Review note recorded");

  return (
    <div className="work-detail">
      <div className="detail-heading">
        <div>
          <span className={`work-status work-status-${selectedItem.status}`}>
            {statusLabel(selectedItem.status)}
          </span>
          <span className="detail-kicker">
            {industryLabel(selectedItem.industry)} · {selectedItem.market}
          </span>
          <h2>{selectedItem.title}</h2>
        </div>
        <span className="detail-id" title="Server-backed task identifier">
          Server task
        </span>
      </div>
      {isLocked && (
        <div className="work-lock-note">
          <LockKeyhole size={16} aria-hidden="true" />
          <span>
            Completed tasks are locked. Reopen this task before editing,
            checking, or attaching evidence; reopening clears its checks and
            review.
          </span>
        </div>
      )}
      <div className="transition-row" aria-label="Task status actions">
        {selectedItem.status === "done" ? (
          <button
            type="button"
            className="secondary-button"
            disabled={pending}
            onClick={() =>
              void onAction({
                type: "transition",
                id: selectedItem.id,
                status: "in-progress",
              })
            }
          >
            <RotateCcw size={15} /> Reopen task
          </button>
        ) : (
          <>
            {selectedItem.status === "in-progress" && (
              <button
                type="button"
                className="secondary-button"
                disabled={pending}
                onClick={() =>
                  void onAction({
                    type: "transition",
                    id: selectedItem.id,
                    status: "queued",
                  })
                }
              >
                Move to queued
              </button>
            )}
            {selectedItem.status === "in-review" && (
              <button
                type="button"
                className="secondary-button"
                disabled={pending}
                onClick={() =>
                  void onAction({
                    type: "transition",
                    id: selectedItem.id,
                    status: "in-progress",
                  })
                }
              >
                Return to work
              </button>
            )}
            {selectedItem.status === "queued" && (
              <button
                type="button"
                className="secondary-button"
                disabled={pending}
                onClick={() =>
                  void onAction({
                    type: "transition",
                    id: selectedItem.id,
                    status: "in-progress",
                  })
                }
              >
                Start work
              </button>
            )}
            {selectedItem.status === "in-progress" && (
              <button
                type="button"
                className="secondary-button"
                disabled={pending}
                onClick={() =>
                  void onAction({
                    type: "transition",
                    id: selectedItem.id,
                    status: "in-review",
                  })
                }
              >
                Send to review
              </button>
            )}
            {selectedItem.status === "in-review" && (
              <button
                type="button"
                className="primary-button"
                disabled={
                  pending || !allChecksDone || !selectedItem.reviewNote.trim()
                }
                onClick={() =>
                  void onAction({
                    type: "transition",
                    id: selectedItem.id,
                    status: "done",
                  })
                }
              >
                <Check size={15} /> Complete task
              </button>
            )}
          </>
        )}
      </div>
      {selectedItem.status === "in-review" &&
        (!allChecksDone || !selectedItem.reviewNote.trim()) && (
          <div className="work-blocked" role="status">
            <CircleAlert size={16} aria-hidden="true" />
            <span>
              Completion is blocked until every quality check is complete and a
              substantive self-review note is recorded.
            </span>
          </div>
        )}
      {detailDraft && (
        <form className="detail-form" onSubmit={onSaveDetails}>
          <div className="detail-form-heading">
            <h3>Task details</h3>
            <span>Save explicitly</span>
          </div>
          <label className="work-field">
            <span>Title</span>
            <input
              disabled={isLocked}
              minLength={10}
              maxLength={140}
              value={detailDraft.title}
              onChange={event =>
                setDetailDraft(
                  current =>
                    current && { ...current, title: event.target.value }
                )
              }
            />
          </label>
          <div className="detail-form-grid">
            <label className="work-field">
              <span>Owner label</span>
              <input
                disabled={isLocked}
                value={detailDraft.ownerLabel}
                onChange={event =>
                  setDetailDraft(
                    current =>
                      current && { ...current, ownerLabel: event.target.value }
                  )
                }
                placeholder="Optional label"
              />
            </label>
            <label className="work-field">
              <span>Priority</span>
              <select
                disabled={isLocked}
                value={detailDraft.priority}
                onChange={event =>
                  setDetailDraft(
                    current =>
                      current && {
                        ...current,
                        priority: event.target.value as WorkPriority,
                      }
                  )
                }
              >
                {WORK_PRIORITIES.map(priority => (
                  <option value={priority.id} key={priority.id}>
                    {priority.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="work-field">
              <span>Target date</span>
              <input
                disabled={isLocked}
                type="datetime-local"
                value={detailDraft.dueAt}
                onChange={event =>
                  setDetailDraft(
                    current =>
                      current && { ...current, dueAt: event.target.value }
                  )
                }
              />
            </label>
          </div>
          <label className="work-field">
            <span>Notes</span>
            <textarea
              disabled={isLocked}
              rows={3}
              value={detailDraft.notes}
              onChange={event =>
                setDetailDraft(
                  current =>
                    current && { ...current, notes: event.target.value }
                )
              }
            />
          </label>
          <button
            type="submit"
            className="secondary-button"
            disabled={isLocked}
          >
            <Save size={15} /> Save details
          </button>
        </form>
      )}
      <section className="detail-section">
        <div className="detail-section-heading">
          <div>
            <span className="eyeline">QUALITY CHECKS</span>
            <h3>Keep the handoff inspectable.</h3>
          </div>
          <span>
            {selectedItem.checks.filter(check => check.done).length}/
            {selectedItem.checks.length}
          </span>
        </div>
        {selectedItem.checks.length ? (
          <div className="check-list">
            {selectedItem.checks.map((check: WorkCheck) => (
              <label
                className={`check-row${check.done ? " is-done" : ""}`}
                key={check.id}
              >
                <input
                  type="checkbox"
                  disabled={isLocked || pending}
                  checked={check.done}
                  onChange={() =>
                    void onAction({
                      type: "check",
                      id: selectedItem.id,
                      checkId: check.id,
                    })
                  }
                />
                <span>{check.label}</span>
              </label>
            ))}
          </div>
        ) : (
          <p className="muted">
            No quality checks were authored for this task.
          </p>
        )}
      </section>
      <section className="detail-section">
        <div className="detail-section-heading">
          <div>
            <span className="eyeline">SELF-REVIEW</span>
            <h3>Record what you checked.</h3>
          </div>
          <span>{selectedItem.reviewNote ? "Recorded" : "Required"}</span>
        </div>
        {selectedItem.reviewNote && (
          <div className="review-record">
            <Check size={15} aria-hidden="true" />
            <p>{selectedItem.reviewNote}</p>
            <small>
              {latestReviewEvent?.at
                ? formatWhen(latestReviewEvent.at)
                : "Local event"}
            </small>
          </div>
        )}
        {selectedItem.status === "in-review" ? (
          <form className="review-form" onSubmit={onSubmitReview}>
            <label className="sr-only" htmlFor="planning-review-note">
              Self-review note
            </label>
            <textarea
              id="planning-review-note"
              required
              minLength={10}
              rows={3}
              value={reviewDraft}
              onChange={event => setReviewDraft(event.target.value)}
              placeholder="Describe the evidence or checks you reviewed before completion."
            />
            <button type="submit" className="secondary-button">
              <ShieldCheck size={15} /> Save self-review
            </button>
          </form>
        ) : (
          <p className="muted">
            Move the task to in-review to record a self-review note. This is not
            independent approval, authenticated approval, or segregation of
            duties.
          </p>
        )}
      </section>
      <section className="detail-section">
        <div className="detail-section-heading">
          <div>
            <span className="eyeline">VERIFIED EVIDENCE</span>
            <h3>Attach actual research snapshots.</h3>
          </div>
          <span>{selectedItem.linkedAnswers.length}/3</span>
        </div>
        <p className="detail-copy">
          Only verified answers already held in this session can be attached. No
          source is fetched and no model request is made.
        </p>
        {selectedItem.linkedAnswers.length > 0 && (
          <div className="attached-answers">
            {selectedItem.linkedAnswers.map(answer => (
              <div className="attached-answer" key={answer.id}>
                <span>
                  <ShieldCheck size={14} aria-hidden="true" /> {answer.question}
                </span>
                <span
                  className="attached-lock-status"
                  role="status"
                  title="Attachments are retained in this local record"
                >
                  <LockKeyhole size={14} aria-hidden="true" /> Retained snapshot
                </span>
              </div>
            ))}
          </div>
        )}
        {eligibleAnswers.length === 0 ? (
          <div className="work-subtle-empty">
            <FileJson size={18} aria-hidden="true" />
            <span>
              No eligible verified answers in this session. Unverified
              candidates are not linkable.
            </span>
          </div>
        ) : selectedItem.linkedAnswers.length < 3 && !isLocked ? (
          <div className="answer-picker">
            {eligibleAnswers
              .filter(
                answer =>
                  !selectedItem.linkedAnswers.some(
                    linked => linked.id === answer.id
                  )
              )
              .map(answer => (
                <button
                  type="button"
                  className="answer-option"
                  key={answer.id}
                  disabled={pending}
                  onClick={() =>
                    void onAction({
                      type: "attach",
                      id: selectedItem.id,
                      answerId: answer.id,
                    })
                  }
                >
                  <span>
                    <ShieldCheck size={14} aria-hidden="true" />
                    <strong>{answer.question}</strong>
                    <small>
                      {answer.evidence.length} verified excerpt
                      {answer.evidence.length === 1 ? "" : "s"} ·{" "}
                      {formatWhen(answer.completedAt)}
                    </small>
                  </span>
                  <Plus size={16} aria-hidden="true" />
                </button>
              ))}
          </div>
        ) : selectedItem.linkedAnswers.length >= 3 ? (
          <p className="muted">Maximum of three evidence snapshots reached.</p>
        ) : (
          <p className="muted">
            Reopen this completed task before attaching evidence.
          </p>
        )}
        {selectedItem.linkedAnswers.map(answer => (
          <div className="attached-evidence" key={answer.id}>
            {(answer as ResearchAnswer & { snapshotProvenance?: string })
              .snapshotProvenance === "historical-import-unverified" && (
              <div className="notice error" role="status">
                Historical import: this snapshot was not freshly verified and
                must not be treated as current evidence.
              </div>
            )}
            <AnswerView answer={answer} />
          </div>
        ))}
      </section>
      <section className="detail-section event-section">
        <div className="detail-section-heading">
          <div>
            <span className="eyeline">LOCAL ACTIVITY</span>
            <h3>Recent task events.</h3>
          </div>
        </div>
        <p className="detail-copy">
          Persisted task activity is an activity view, not a tamper-evident audit
          log. Owner labels remain unverified.
        </p>
        <ol className="event-list">
          {[...selectedItem.events].reverse().map((event, index) => (
            <li key={`${event.at}-${event.message}-${index}`}>
              <time dateTime={event.at}>{formatWhen(event.at)}</time>
              <span>{event.message}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
