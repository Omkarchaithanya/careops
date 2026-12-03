import type { Dispatch, FormEvent, RefObject, SetStateAction } from "react";
import { Check, Plus, Sparkles, X } from "lucide-react";
import type { IndustryId } from "@shared/industries";
import { INDUSTRIES } from "@shared/industries";
import type { WorkItem } from "./operations-core";
import { WORK_PRIORITIES } from "./operations-core";
import type { WorkPriority } from "./operations-core";
import type { ServicePack } from "./service-packs";

export type WorkCreateDraft = {
  title: string;
  industry: IndustryId;
  market: WorkItem["market"];
  service: string;
  ownerLabel: string;
  priority: WorkPriority;
  dueAt: string;
  notes: string;
  checkLabels: string[];
};

export type WorkCreateFormProps = {
  draft: WorkCreateDraft;
  setDraft: Dispatch<SetStateAction<WorkCreateDraft>>;
  packs: ServicePack[];
  currentPack: ServicePack | null;
  availablePacks: ServicePack[];
  titleRef: RefObject<HTMLInputElement | null>;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onResetTemplateFields: () => void;
  onIndustryChange: (industry: IndustryId) => void;
};

export function WorkCreateForm({
  draft,
  setDraft,
  packs,
  currentPack,
  availablePacks,
  titleRef,
  onClose,
  onSubmit,
  onResetTemplateFields,
  onIndustryChange,
}: WorkCreateFormProps) {
  const updateCheckLabel = (index: number, label: string) => {
    setDraft(current => ({
      ...current,
      checkLabels: current.checkLabels.map((currentLabel, currentIndex) =>
        currentIndex === index ? label : currentLabel
      ),
    }));
  };

  const addCheck = () => {
    setDraft(current =>
      current.checkLabels.length >= 8
        ? current
        : { ...current, checkLabels: [...current.checkLabels, ""] }
    );
  };

  const removeCheck = (index: number) => {
    setDraft(current =>
      current.checkLabels.length <= 1
        ? current
        : {
            ...current,
            checkLabels: current.checkLabels.filter(
              (_, currentIndex) => currentIndex !== index
            ),
          }
    );
  };

  return (
    <section className="work-create-card" aria-labelledby="create-task-title">
      <div className="work-card-heading">
        <div>
          <span className="eyeline">NEW TASK · LOCAL PLANNING</span>
          <h2 id="create-task-title">Start with a real user task.</h2>
          <p>
            No client, ticket, operator, outcome, or SLA records are preloaded.
          </p>
        </div>
        <button
          type="button"
          className="icon-button"
          aria-label="Close new task form"
          onClick={onClose}
        >
          <X size={19} />
        </button>
      </div>
      <form className="work-form" onSubmit={onSubmit}>
        <div className="work-form-grid">
          <label className="work-field work-field-wide">
            <span>
              Task title <em>10–140 characters</em>
            </span>
            <input
              ref={titleRef}
              required
              minLength={10}
              maxLength={140}
              value={draft.title}
              onChange={event =>
                setDraft(current => ({ ...current, title: event.target.value }))
              }
              placeholder="e.g. Review public payer guidance for intake handoff"
            />
          </label>
          <label className="work-field">
            <span>Industry</span>
            <select
              value={draft.industry}
              onChange={event =>
                onIndustryChange(event.target.value as IndustryId)
              }
            >
              {INDUSTRIES.map(industry => (
                <option value={industry.id} key={industry.id}>
                  {industry.label}
                </option>
              ))}
            </select>
          </label>
          <label className="work-field">
            <span>Service playbook</span>
            <select
              value={draft.service}
              onChange={event => {
                const pack = packs.find(
                  candidate =>
                    candidate.service === event.target.value &&
                    candidate.industry === draft.industry
                );
                setDraft(current => ({
                  ...current,
                  service: event.target.value,
                  checkLabels: pack?.checks ?? current.checkLabels,
                }));
              }}
            >
              {availablePacks.length ? (
                availablePacks.map(pack => (
                  <option
                    value={pack.service}
                    key={`${pack.industry}-${pack.service}`}
                  >
                    {pack.title}
                  </option>
                ))
              ) : (
                <option value="">No playbook available</option>
              )}
            </select>
          </label>
          <label className="work-field">
            <span>Market scope</span>
            <select
              value={draft.market}
              onChange={event =>
                setDraft(current => ({
                  ...current,
                  market: event.target.value as WorkItem["market"],
                }))
              }
            >
              <option value="US">United States</option>
              <option value="IN">India</option>
              <option value="BOTH">US + India</option>
            </select>
          </label>
          <label className="work-field">
            <span>Priority</span>
            <select
              value={draft.priority}
              onChange={event =>
                setDraft(current => ({
                  ...current,
                  priority: event.target.value as WorkPriority,
                }))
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
            <span>
              Owner label <em>optional, not verified</em>
            </span>
            <input
              value={draft.ownerLabel}
              onChange={event =>
                setDraft(current => ({
                  ...current,
                  ownerLabel: event.target.value,
                }))
              }
              placeholder="e.g. Intake pod"
            />
          </label>
          <label className="work-field">
            <span>
              Target date <em>optional</em>
            </span>
            <input
              type="datetime-local"
              value={draft.dueAt}
              onChange={event =>
                setDraft(current => ({ ...current, dueAt: event.target.value }))
              }
            />
          </label>
          <label className="work-field work-field-wide">
            <span>
              Notes <em>public, non-sensitive planning context</em>
            </span>
            <textarea
              rows={3}
              value={draft.notes}
              onChange={event =>
                setDraft(current => ({ ...current, notes: event.target.value }))
              }
              placeholder="What should a reviewer be able to check? Avoid client or protected information."
            />
          </label>
        </div>
        <div className="suggestion-panel">
          <div>
            <span className="eyeline">
              <Sparkles size={13} aria-hidden="true" /> AUTHORED SUGGESTIONS
            </span>
            <h3>{currentPack?.title ?? "Choose a playbook"}</h3>
            <p>
              {currentPack?.summary ??
                "Select an industry with an available service playbook."}
            </p>
          </div>
          <div className="suggestion-checks">
            {draft.checkLabels.length ? (
              draft.checkLabels.map((label, index) => (
                <div className="suggestion-check-row" key={index}>
                  <label
                    className="suggestion-check"
                    htmlFor={`quality-check-${index + 1}`}
                  >
                    <Check size={13} aria-hidden="true" />
                    <span>Check {index + 1}</span>
                    <input
                      id={`quality-check-${index + 1}`}
                      required
                      minLength={3}
                      maxLength={160}
                      value={label}
                      onChange={event =>
                        updateCheckLabel(index, event.target.value)
                      }
                    />
                  </label>
                  <button
                    type="button"
                    className="icon-button suggestion-check-remove"
                    aria-label={`Remove quality check ${index + 1}`}
                    title="Remove quality check"
                    disabled={draft.checkLabels.length <= 1}
                    onClick={() => removeCheck(index)}
                  >
                    <X size={15} aria-hidden="true" />
                  </button>
                </div>
              ))
            ) : (
              <span>No suggested checks for this selection.</span>
            )}
            <button
              type="button"
              className="text-button suggestion-check-add"
              disabled={draft.checkLabels.length >= 8}
              onClick={addCheck}
            >
              <Plus size={14} aria-hidden="true" /> Add quality check
            </button>
          </div>
          {currentPack?.researchQuestion && (
            <p className="suggestion-question">
              <strong>Suggested public question:</strong>{" "}
              {currentPack.researchQuestion}
            </p>
          )}
        </div>
        <div className="work-form-actions">
          <button
            type="button"
            className="text-button"
            onClick={onResetTemplateFields}
          >
            Reset template fields
          </button>
          <span className="form-hint">
            Suggestions are editable quality checks; they do not submit
            research.
          </span>
          <button type="submit" className="primary-button work-button">
            <Plus size={16} aria-hidden="true" /> Create task
          </button>
        </div>
      </form>
    </section>
  );
}
