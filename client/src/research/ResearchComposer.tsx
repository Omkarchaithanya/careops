import { useRef, type FormEvent } from "react";
import {
  ArrowRight,
  Building2,
  Check,
  Compass,
  Globe2,
  Link2,
  Loader2,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import type { ResearchCountry } from "@shared/research";
import type { ResearchDraft } from "./workspace-types";
import { INDUSTRIES, industryLabel, type IndustryId } from "@shared/industries";

export type ResearchAccessState = {
  signedIn: boolean;
  canSpend: boolean;
  csrfToken: string | null;
};

export type ResearchReadinessState = {
  status: "ok" | "unavailable";
  database: { status: "ready" | "unavailable"; message: string };
  search: { status: "ready" | "unavailable"; message: string };
  checkedAt: string;
  operationsEnabled: false;
};

export const researchPrompts = [
  {
    title: "Company intelligence",
    label: "Understand the market",
    icon: Building2,
    question:
      "How do healthcare BPO companies describe their revenue-cycle services for US and India clients on their official websites?",
  },
  {
    title: "Regulatory landscape",
    label: "Find the primary source",
    icon: ShieldCheck,
    question:
      "What do official public sources say about prior authorization in the US and cashless claims exchange in India?",
  },
  {
    title: "Operations playbooks",
    label: "Explore better workflows",
    icon: Compass,
    question:
      "What public guidance do healthcare organizations provide on claim documentation and revenue-cycle workflow quality?",
  },
];

export function validateDraft(draft: ResearchDraft): string | null {
  const q = draft.question.trim();
  if (q.length < 10 || q.length > 600)
    return "Enter a public research question between 10 and 600 characters.";
  if (draft.mode === "direct") {
    const urls = draft.sourceUrls.map(u => u.trim()).filter(Boolean);
    if (!urls.length)
      return "Add at least one actual public HTTPS page to inspect.";
    if (
      urls.some(value => {
        try {
          const u = new URL(value);
          return (
            u.protocol !== "https:" ||
            !u.hostname ||
            Boolean(u.username || u.password) ||
            Boolean(u.port && u.port !== "443")
          );
        } catch {
          return true;
        }
      })
    )
      return "Use actual public HTTPS URLs without credentials or custom ports.";
  }
  return null;
}

export default function ResearchComposer({
  draft,
  updateDraft,
  submit,
  pending,
  error,
  access,
  readiness,
  authLoading,
  onSignIn,
}: {
  draft: ResearchDraft;
  updateDraft: (draft: ResearchDraft) => void;
  submit: () => void;
  pending: boolean;
  error: string | null;
  access: ResearchAccessState | null;
  readiness: ResearchReadinessState | null;
  authLoading: boolean;
  onSignIn: () => void;
}) {
  const form = useRef<HTMLFormElement>(null);
  const patch = (value: Partial<ResearchDraft>) =>
    updateDraft({ ...draft, ...value });
  const databaseReady = readiness?.database.status === "ready";
  const webReady =
    Boolean(access?.signedIn && access.canSpend) &&
    databaseReady &&
    readiness?.search.status === "ready";
  const directReady = Boolean(access?.signedIn) && databaseReady;
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit();
  };
  return (
    <>
      <section className="query-card" aria-labelledby="query-heading">
        <div className="query-card-top">
          <div>
            <span className="eyeline">YOUR RESEARCH DESK</span>
            <h2 id="query-heading">What would you like to understand?</h2>
          </div>
          <span className="soft-badge">
            <ShieldCheck size={14} /> Source matching
          </span>
        </div>
        <form ref={form} onSubmit={onSubmit} noValidate>
          <fieldset
            disabled={pending || authLoading}
            className="composer-fields"
          >
            <div
              className="mode-switch"
              role="group"
              aria-label="Research mode"
            >
              <button
                type="button"
                aria-pressed={draft.mode === "web"}
                disabled={!webReady}
                onClick={() => patch({ mode: "web" })}
              >
                <Globe2 size={16} /> Explore the web
              </button>
              <button
                type="button"
                aria-pressed={draft.mode === "direct"}
                disabled={!directReady}
                onClick={() => patch({ mode: "direct" })}
              >
                <Link2 size={16} /> Inspect sources
              </button>
            </div>
            <label htmlFor="research-question" className="sr-only">
              Research question
            </label>
            <textarea
              id="research-question"
              name="question"
              value={draft.question}
              onChange={e => patch({ question: e.target.value })}
              placeholder="Ask about a company, a public policy, or a better BPO workflow…"
              minLength={10}
              maxLength={600}
              aria-describedby="question-help query-error"
              onKeyDown={e => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  form.current?.requestSubmit();
                }
              }}
            />
            <div className="question-meta">
              <span id="question-help">
                Public business questions only. No patient, customer,
                financial-account or private client information.
              </span>
              <span>{draft.question.length}/600</span>
            </div>
            <div className="composer-options">
              <label className="industry-field" htmlFor="research-industry">
                <span>Requested industry</span>
                <select
                  id="research-industry"
                  value={draft.industry ?? "healthcare"}
                  onChange={e =>
                    patch({ industry: e.target.value as IndustryId })
                  }
                >
                  {INDUSTRIES.map(industry => (
                    <option key={industry.id} value={industry.id}>
                      {industry.label}
                    </option>
                  ))}
                </select>
              </label>
              <fieldset className="scope-field">
                <legend>Requested market</legend>
                <div className="scope-switch">
                  {(["BOTH", "US", "IN"] as ResearchCountry[]).map(scope => (
                    <label
                      key={scope}
                      className={draft.country === scope ? "selected" : ""}
                    >
                      <input
                        type="radio"
                        name="country"
                        value={scope}
                        checked={draft.country === scope}
                        onChange={() => patch({ country: scope })}
                      />
                      {scope === "BOTH" ? (
                        <Globe2 size={14} />
                      ) : (
                        <span className="country-code">{scope}</span>
                      )}
                      <span>
                        {scope === "BOTH"
                          ? "US + India"
                          : scope === "US"
                            ? "United States"
                            : "India"}
                      </span>
                      {draft.country === scope && <Check size={12} />}
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>
            {draft.mode === "direct" && (
              <div className="direct-sources">
                <div className="field-heading">
                  <label htmlFor="source-url-0">Public source pages</label>
                  <span>Up to 2 · no model call</span>
                </div>
                <p id="source-help">
                  HTML or plain text. Private portals and PDF-only pages are not
                  supported.
                </p>
                {draft.sourceUrls.map((url, index) => (
                  <div className="source-input" key={index}>
                    <Link2 size={16} />
                    <input
                      id={`source-url-${index}`}
                      type="url"
                      value={url}
                      placeholder="Paste an actual public HTTPS page URL"
                      aria-label={`Public source URL ${index + 1}`}
                      aria-describedby="source-help query-error"
                      onChange={e =>
                        patch({
                          sourceUrls: draft.sourceUrls.map((u, i) =>
                            i === index ? e.target.value : u
                          ),
                        })
                      }
                    />
                    {draft.sourceUrls.length > 1 && (
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={`Remove source ${index + 1}`}
                        onClick={() =>
                          patch({
                            sourceUrls: draft.sourceUrls.filter(
                              (_, i) => i !== index
                            ),
                          })
                        }
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                ))}
                {draft.sourceUrls.length < 2 && (
                  <button
                    type="button"
                    className="text-button"
                    onClick={() =>
                      patch({ sourceUrls: [...draft.sourceUrls, ""] })
                    }
                  >
                    <Plus size={14} /> Add a second source
                  </button>
                )}
              </div>
            )}
          </fieldset>
          {!access?.signedIn && !authLoading && (
            <div className="notice access-gate" role="status">
              <strong>Sign in with Manus to research.</strong> This workspace
              uses the existing Manus session; it does not create a second
              login.
              <button type="button" className="text-button" onClick={onSignIn}>
                Sign in with Manus <ArrowRight size={14} />
              </button>
            </div>
          )}
          {access?.signedIn && !databaseReady && readiness && (
            <div className="notice error" role="alert">
              <strong>Research is temporarily unavailable.</strong>{" "}
              {readiness.database.message || "The database is not ready."}
            </div>
          )}
          {access?.signedIn &&
            databaseReady &&
            draft.mode === "web" &&
            !access.canSpend && (
              <div className="notice access-gate" role="status">
                <strong>Web search needs an existing owner grant.</strong> Ask
                the Manus workspace owner to grant paid-search access. No
                first-user administrator is created. Direct-source inspection
                remains available.
              </div>
            )}
          {access?.signedIn &&
            databaseReady &&
            draft.mode === "web" &&
            readiness?.search.status !== "ready" && (
              <div className="notice error" role="alert">
                <strong>Web search is unavailable.</strong>{" "}
                {readiness?.search.message ||
                  "The search service is not ready."}
              </div>
            )}
          <div id="query-error" aria-live="polite">
            {error && (
              <div className="notice error" role="alert">
                {error}
              </div>
            )}
          </div>
          <div className="composer-footer">
            <span>
              {draft.mode === "web"
                ? "One live search. Every quotation checked."
                : "Fresh page retrieval. No AI search charge."}
              <small>Failed attempts also count toward request limits.</small>
            </span>
            <button
              type="submit"
              className="primary-button"
              disabled={
                pending ||
                authLoading ||
                draft.question.trim().length < 10 ||
                (draft.mode === "web" ? !webReady : !directReady)
              }
            >
              {pending ? (
                <Loader2 size={17} className="spin" />
              ) : (
                <Search size={17} />
              )}
              <span>
                {pending
                  ? "Researching…"
                  : draft.mode === "web"
                    ? "Start research"
                    : "Inspect sources"}
              </span>
              {!pending && <ArrowRight size={17} />}
            </button>
          </div>
          <div className="composer-shortcut">
            <kbd>Ctrl / ⌘</kbd> + <kbd>Enter</kbd> to submit · no automatic
            retries
          </div>
        </form>
      </section>
      <section className="starting-points" aria-labelledby="starting-heading">
        <div className="section-heading">
          <h2 id="starting-heading">A good place to start</h2>
          <span>Pick a prompt, then make it yours</span>
        </div>
        <div className="prompt-grid">
          {researchPrompts.map(({ title, label, icon: Icon, question }) => (
            <button
              type="button"
              className="prompt-card"
              key={title}
              disabled={pending}
              onClick={() => {
                const sector = industryLabel(draft.industry);
                const sectorQuestion =
                  title === "Company intelligence"
                    ? `How do official ${sector} BPO providers describe their services for US and India clients?`
                    : title === "Regulatory landscape"
                      ? `What official public guidance should be reviewed when designing ${sector} outsourcing processes in the US and India?`
                      : `What do official public sources say about quality review, exception handling and human escalation in ${sector} BPO workflows?`;
                patch({
                  question:
                    draft.industry && draft.industry !== "healthcare"
                      ? sectorQuestion
                      : question,
                  mode: "web",
                });
                document.getElementById("research-question")?.focus();
              }}
            >
              <span className="prompt-icon">
                <Icon size={19} />
              </span>
              <span>
                <small>{label}</small>
                <strong>{title}</strong>
              </span>
              <ArrowRight size={16} />
            </button>
          ))}
        </div>
        <p className="quiet-note">
          Prompts only fill your draft. They never start a request.
        </p>
      </section>
    </>
  );
}
