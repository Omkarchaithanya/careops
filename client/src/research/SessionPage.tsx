import { useMemo, useState } from "react";
import {
  Bookmark,
  Download,
  GitCompareArrows,
  History,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import { Link } from "wouter";
import type { ResearchAnswer } from "@shared/research";
import { researchAnswerForExport } from "@shared/research";
import { INDUSTRIES, industryLabel, type IndustryId } from "@shared/industries";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { AnswerView } from "./EvidenceView";
import { filterHistory, formatDate, scopeLabel } from "./workspace-utils";

type ScopeFilter = "ALL" | "US" | "IN" | "BOTH";
type StatusFilter = "ALL" | ResearchAnswer["status"];
type SessionPageProps = {
  history: ResearchAnswer[];
  savedIds: string[];
  compareIds: string[];
  selected: ResearchAnswer | null;
  onOpen: (answer: ResearchAnswer) => void;
  onSave: (id: string) => void;
  onCompare: (id: string) => void;
  onClear: () => void;
  onUndo: () => void;
  canUndo: boolean;
  onCompareOpen: () => void;
};

const initialFilters = {
  query: "",
  scope: "ALL" as ScopeFilter,
  status: "ALL" as StatusFilter,
  industry: "ALL" as "ALL" | IndustryId,
  savedOnly: false,
};

function downloadSession(history: ResearchAnswer[]) {
  const blob = new Blob(
    [JSON.stringify(history.map(researchAnswerForExport), null, 2)],
    {
      type: "application/json;charset=utf-8",
    }
  );
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = "careops-session.json";
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
}

function statusLabel(answer: ResearchAnswer) {
  const count = `${answer.evidence.length} verified excerpt${answer.evidence.length === 1 ? "" : "s"}`;
  return answer.status === "verified-excerpts"
    ? count
    : `${count} · No verified answer`;
}

export default function SessionPage({
  history,
  savedIds,
  compareIds,
  selected,
  onOpen,
  onSave,
  onCompare,
  onClear,
  onUndo,
  canUndo,
  onCompareOpen,
}: SessionPageProps) {
  const [filters, setFilters] = useState(initialFilters);
  const savedSet = useMemo(() => new Set(savedIds), [savedIds]);
  const compareSet = useMemo(() => new Set(compareIds), [compareIds]);
  const visibleHistory = useMemo(
    () => filterHistory(history, { ...filters, savedIds }),
    [filters, history, savedIds]
  );
  const selectedOutsideFilters =
    selected !== null &&
    !visibleHistory.some(answer => answer.id === selected.id);
  const hasFilters =
    Boolean(filters.query.trim()) ||
    filters.scope !== "ALL" ||
    filters.status !== "ALL" ||
    filters.industry !== "ALL" ||
    filters.savedOnly;
  const resetFilters = () => setFilters(initialFilters);
  const updateFilter = <K extends keyof typeof initialFilters>(
    key: K,
    value: (typeof initialFilters)[K]
  ) => setFilters(current => ({ ...current, [key]: value }));

  return (
    <div className="session-page">
      <header className="page-heading">
        <div>
          <span className="eyeline">THIS SESSION</span>
          <h1>Good research deserves a second look.</h1>
          <p>
            Review the answers returned in this tab, revisit their exact
            evidence, and compare up to two results without re-running a
            request.
          </p>
          <span className="soft-badge">Memory only · no persistence</span>
        </div>
        <div className="session-actions">
          {history.length > 0 && (
            <button
              type="button"
              className="secondary-button"
              onClick={() => downloadSession(history)}
            >
              <Download size={16} aria-hidden="true" /> Local export
            </button>
          )}
          {history.length > 0 && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <button type="button" className="secondary-button">
                  <Trash2 size={16} aria-hidden="true" /> Clear session
                </button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Clear this session?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This removes the answers held in memory for this tab.
                    Nothing is persisted, and the session history will be lost
                    on refresh.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep history</AlertDialogCancel>
                  <AlertDialogAction
                    className="primary-button"
                    onClick={onClear}
                  >
                    Clear session
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      </header>

      <p className="notice">
        Session memory only · up to 12 answers · lost on refresh · no
        persistence
      </p>
      {selected && history.length > 0 && (
        <a href="#selected-evidence" className="text-button">
          View selected evidence
        </a>
      )}
      {canUndo && (
        <div className="notice" role="status" aria-live="polite">
          <span>Session history cleared.</span>
          <button type="button" className="secondary-button" onClick={onUndo}>
            <RotateCcw size={15} aria-hidden="true" /> Undo clear
          </button>
        </div>
      )}

      {history.length === 0 ? (
        <section className="empty-state" aria-labelledby="session-empty-title">
          <History size={24} aria-hidden="true" />
          <h2 id="session-empty-title">No returned answers yet</h2>
          <p>
            Submit a live research question and the actual response will appear
            here. There are no placeholder records in this session.
          </p>
          <Link href="/" className="primary-button">
            Start research
          </Link>
        </section>
      ) : (
        <>
          <section className="filter-bar" aria-label="Filter session history">
            <label className="search-field">
              <Search size={16} aria-hidden="true" />
              <span className="sr-only">Search history</span>
              <input
                type="search"
                aria-label="Search history"
                value={filters.query}
                onChange={event => updateFilter("query", event.target.value)}
                placeholder="Search questions and verified excerpts"
              />
            </label>
            <label>
              <span className="sr-only">Requested scope</span>
              <select
                aria-label="Requested scope"
                value={filters.scope}
                onChange={event =>
                  updateFilter("scope", event.target.value as ScopeFilter)
                }
              >
                <option value="ALL">All scopes</option>
                <option value="US">United States</option>
                <option value="IN">India</option>
                <option value="BOTH">US + India</option>
              </select>
            </label>
            <label>
              <span className="sr-only">Requested industry</span>
              <select
                aria-label="Requested industry"
                value={filters.industry}
                onChange={event =>
                  updateFilter(
                    "industry",
                    event.target.value as "ALL" | IndustryId
                  )
                }
              >
                <option value="ALL">All industries</option>
                {INDUSTRIES.map(industry => (
                  <option key={industry.id} value={industry.id}>
                    {industry.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="sr-only">Answer status</span>
              <select
                aria-label="Answer status"
                value={filters.status}
                onChange={event =>
                  updateFilter("status", event.target.value as StatusFilter)
                }
              >
                <option value="ALL">All statuses</option>
                <option value="verified-excerpts">Verified excerpts</option>
                <option value="no-verified-answer">No verified answer</option>
              </select>
            </label>
            <button
              type="button"
              className="secondary-button"
              aria-pressed={filters.savedOnly}
              onClick={() => updateFilter("savedOnly", !filters.savedOnly)}
            >
              <Bookmark size={16} aria-hidden="true" /> Saved
            </button>
          </section>

          <div className="session-layout">
            <section className="session-list" aria-label="Session history">
              <div className="session-list-heading">
                <div>
                  <span className="muted">
                    {visibleHistory.length} result
                    {visibleHistory.length === 1 ? "" : "s"}
                  </span>
                  <span className="muted"> · {history.length} in session</span>
                </div>
                <button
                  type="button"
                  className="primary-button"
                  disabled={compareIds.length !== 2}
                  onClick={onCompareOpen}
                >
                  Compare selected ({compareIds.length}/2)
                </button>
              </div>
              {visibleHistory.length === 0 ? (
                <div className="empty-state no-results">
                  <Search size={21} aria-hidden="true" />
                  <h2>No history matches those filters</h2>
                  <p>Try a broader search or clear the local filters.</p>
                  {hasFilters && (
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={resetFilters}
                    >
                      Reset filters
                    </button>
                  )}
                </div>
              ) : (
                visibleHistory.map(answer => {
                  const saved = savedSet.has(answer.id);
                  const comparing = compareSet.has(answer.id);
                  const compareDisabled = compareIds.length >= 2 && !comparing;
                  return (
                    <div
                      className={`session-row${selected?.id === answer.id ? " selected" : ""}`}
                      key={answer.id}
                    >
                      <button
                        type="button"
                        className="session-open"
                        onClick={() => onOpen(answer)}
                      >
                        <strong>{answer.question}</strong>
                        <span className="muted">
                          {formatDate(answer.searchedAt)} · Requested scope:{" "}
                          {scopeLabel(answer.country)}
                          {" · "}
                          {industryLabel(answer.industry)}
                        </span>
                        <span
                          className={`status-pill ${answer.status === "verified-excerpts" ? "verified" : "unverified"}`}
                        >
                          {statusLabel(answer)}
                        </span>
                      </button>
                      <div className="session-row-actions">
                        <button
                          type="button"
                          className="icon-button"
                          aria-label={
                            saved
                              ? `Remove ${answer.question} from saved answers`
                              : `Save ${answer.question}`
                          }
                          aria-pressed={saved}
                          onClick={() => onSave(answer.id)}
                        >
                          <Bookmark
                            size={17}
                            fill={saved ? "currentColor" : "none"}
                            aria-hidden="true"
                          />
                        </button>
                        <button
                          type="button"
                          className="icon-button"
                          aria-label={
                            comparing
                              ? `Remove ${answer.question} from comparison`
                              : `Compare ${answer.question}`
                          }
                          aria-pressed={comparing}
                          disabled={compareDisabled}
                          onClick={() => onCompare(answer.id)}
                        >
                          <GitCompareArrows size={17} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </section>

            <section
              id="selected-evidence"
              className="session-detail"
              aria-label="Selected answer"
            >
              {selectedOutsideFilters && (
                <div className="notice" role="status">
                  <span>
                    Selected result is outside the current filters. Its original
                    evidence remains below.
                  </span>
                  <button
                    type="button"
                    className="text-button"
                    onClick={resetFilters}
                  >
                    Reset filters
                  </button>
                </div>
              )}
              {selected ? (
                <AnswerView
                  key={selected.id}
                  answer={selected}
                  saved={savedSet.has(selected.id)}
                  onSave={() => onSave(selected.id)}
                />
              ) : (
                <div className="empty-state">
                  <History size={21} aria-hidden="true" />
                  <p>Select an answer to inspect its evidence.</p>
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
