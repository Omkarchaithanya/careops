import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpenText,
  Check,
  ChevronRight,
  CircleAlert,
  Clock3,
  Download,
  ExternalLink,
  FileJson,
  FileText,
  Globe2,
  History,
  Link2,
  Loader2,
  Menu,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import type {
  ResearchAnswer,
  ResearchCountry,
  ResearchInput,
} from "@shared/research";
import "./research.css";

export interface ResearchWorkspaceProps {
  page: "research" | "sources" | "history" | "setup";
}

type Notice = { tone: "error" | "info"; text: string } | null;

const questionPrompts = [
  "Compare the current public prior-authorization requirements for a selected service in the US and India.",
  "Which public regulator guidance should an operations team review before changing an insurance workflow?",
  "Find the latest public filing or circular that defines a relevant payer or hospital-operations requirement.",
];

function formatDate(value: string) {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      });
}

function shortDomain(value: string) {
  try {
    return new URL(value).hostname.replace(/^www\./, "");
  } catch {
    return value;
  }
}

function isPublicHttps(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && Boolean(url.hostname);
  } catch {
    return false;
  }
}

function escapeMarkdown(value: string) {
  return value.replace(/[\\`*_[\]<>]/g, "\\$&");
}

function answerAsMarkdown(answer: ResearchAnswer) {
  const lines = [
    `# ${escapeMarkdown(answer.question)}`,
    "",
    `- Status: ${escapeMarkdown(answer.status)}`,
    `- Country: ${escapeMarkdown(answer.country)}`,
    `- Mode: ${escapeMarkdown(answer.mode)}`,
    `- Searched at: ${escapeMarkdown(answer.searchedAt)}`,
    `- Completed at: ${escapeMarkdown(answer.completedAt)}`,
    `- Model: ${escapeMarkdown(answer.model ?? "Not returned")}`,
    `- Prompt version: ${escapeMarkdown(answer.promptVersion || "Not returned")}`,
    "",
    escapeMarkdown(answer.message),
  ];

  if (answer.warnings.length) {
    lines.push(
      "",
      "## Warnings",
      ...answer.warnings.map(warning => `- ${escapeMarkdown(warning)}`)
    );
  }

  if (answer.evidence.length) {
    lines.push("", "## Verified excerpts");
    answer.evidence.forEach((evidence, index) => {
      lines.push(
        "",
        `### ${index + 1}. ${escapeMarkdown(evidence.title)}`,
        `Source: [${escapeMarkdown(evidence.url)}](${evidence.url})`,
        `Domain: ${escapeMarkdown(evidence.domain)}`,
        `Retrieved: ${escapeMarkdown(evidence.retrievedAt)}`,
        `Source date: ${escapeMarkdown(evidence.sourceDate ?? "Unknown (not established by this extractor)")}`,
        `Content hash: ${escapeMarkdown(evidence.contentHash)}`,
        `Verification: ${escapeMarkdown(evidence.verification)}`,
        "",
        ...evidence.quote.split("\n").map(line => `> ${escapeMarkdown(line)}`),
        "",
        escapeMarkdown(evidence.context)
      );
    });
  }

  if (answer.rejectedSources.length) {
    lines.push(
      "",
      "## Rejected sources",
      ...answer.rejectedSources.flatMap(source => [
        "",
        `- ${escapeMarkdown(source.url)} — ${escapeMarkdown(source.reason)}`,
      ])
    );
  }

  return `${lines.join("\n").trim()}\n`;
}

function downloadAnswer(answer: ResearchAnswer, format: "md" | "json") {
  const body =
    format === "md"
      ? answerAsMarkdown(answer)
      : JSON.stringify(answer, null, 2);
  const mime =
    format === "md"
      ? "text/markdown;charset=utf-8"
      : "application/json;charset=utf-8";
  const extension = format === "md" ? "md" : "json";
  const blob = new Blob([body], { type: mime });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = `careops-research-${answer.id}.${extension}`;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
}

function NavLink({
  href,
  active,
  label,
  icon,
  onNavigate,
}: {
  href: string;
  active: boolean;
  label: string;
  icon: ReactNode;
  onNavigate: () => void;
}) {
  return (
    <Link
      className={`research-nav-link${active ? " active" : ""}`}
      href={href}
      aria-current={active ? "page" : undefined}
      onClick={onNavigate}
    >
      <span className="research-nav-icon" aria-hidden="true">
        {icon}
      </span>
      <span>{label}</span>
      {active && <ChevronRight size={14} aria-hidden="true" />}
    </Link>
  );
}

function Sidebar({
  page,
  open,
  close,
}: {
  page: ResearchWorkspaceProps["page"];
  open: boolean;
  close: () => void;
}) {
  return (
    <>
      {open && (
        <button
          className="research-backdrop"
          aria-label="Close research navigation"
          onClick={close}
        />
      )}
      <aside
        id="research-sidebar"
        className={`research-sidebar${open ? " open" : ""}`}
        aria-label="CareOps research navigation"
      >
        <div className="research-brand-row">
          <Link className="research-brand" href="/" onClick={close}>
            <img src="/careops-mark.svg" alt="" />
            <span>
              <strong>
                careops<span aria-hidden="true">.</span>
              </strong>
              <small>Public research workspace</small>
            </span>
          </Link>
          <button
            className="research-icon-button mobile-only"
            aria-label="Close research navigation"
            onClick={close}
          >
            <X size={18} />
          </button>
        </div>

        <nav className="research-nav" aria-label="Research sections">
          <div className="research-nav-label">Workspace</div>
          <NavLink
            href="/"
            active={page === "research"}
            label="Research"
            icon={<Search size={16} />}
            onNavigate={close}
          />
          <NavLink
            href="/sources"
            active={page === "sources"}
            label="Source policy"
            icon={<BookOpenText size={16} />}
            onNavigate={close}
          />
          <NavLink
            href="/history"
            active={page === "history"}
            label="This session"
            icon={<History size={16} />}
            onNavigate={close}
          />
          <NavLink
            href="/setup"
            active={page === "setup"}
            label="Sign-in later"
            icon={<ShieldCheck size={16} />}
            onNavigate={close}
          />
        </nav>

        <div className="research-sidebar-bottom">
          <div className="research-sidebar-note">
            <div className="research-note-kicker">
              <span className="research-live-dot" /> Live public sources only
            </div>
            <p>No dummy findings or fallback records are shown.</p>
          </div>
          <div className="research-limit-note">
            <span>Search ceilings</span>
            <strong>20 / day · 4 / caller / hour</strong>
          </div>
        </div>
      </aside>
    </>
  );
}

function TopBar({
  page,
  openMenu,
  mobileOpen,
}: {
  page: ResearchWorkspaceProps["page"];
  openMenu: () => void;
  mobileOpen: boolean;
}) {
  const labels: Record<ResearchWorkspaceProps["page"], string> = {
    research: "Research",
    sources: "Source policy",
    history: "This session",
    setup: "Sign-in later",
  };
  return (
    <header className="research-topbar">
      <div className="research-topbar-title">
        <button
          className="research-icon-button mobile-only"
          aria-label="Open research navigation"
          aria-controls="research-sidebar"
          aria-expanded={mobileOpen}
          onClick={openMenu}
        >
          <Menu size={18} />
        </button>
        <div>
          <span className="research-breadcrumb">
            CareOps <span aria-hidden="true">/</span> Public workspace
          </span>
          <strong>{labels[page]}</strong>
        </div>
      </div>
      <div className="research-topbar-status">
        <span className="research-status-mark">
          <Globe2 size={14} />
        </span>
        <span>US + India</span>
        <span className="research-topbar-divider" aria-hidden="true" />
        <span>Public research</span>
      </div>
    </header>
  );
}

function Composer({
  onAnswer,
  currentAnswer,
  setCurrentAnswer,
}: {
  onAnswer: (answer: ResearchAnswer) => void;
  currentAnswer: ResearchAnswer | null;
  setCurrentAnswer: (answer: ResearchAnswer | null) => void;
}) {
  const [question, setQuestion] = useState("");
  const [country, setCountry] = useState<ResearchCountry>("BOTH");
  const [sourceUrls, setSourceUrls] = useState([""]);
  const [notice, setNotice] = useState<Notice>(null);
  const answerMutation = trpc.research.answer.useMutation();
  const trimmedQuestion = question.trim();
  const invalidSource = sourceUrls.some(
    url => url.trim() && !isPublicHttps(url.trim())
  );
  const questionTooShort =
    trimmedQuestion.length > 0 && trimmedQuestion.length < 10;
  const canSubmit =
    !answerMutation.isPending &&
    trimmedQuestion.length >= 10 &&
    trimmedQuestion.length <= 600 &&
    !invalidSource;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (answerMutation.isPending) return;
    if (trimmedQuestion.length < 10 || trimmedQuestion.length > 600) {
      setNotice({
        tone: "error",
        text: "Enter a question between 10 and 600 characters.",
      });
      return;
    }
    if (invalidSource) {
      setNotice({
        tone: "error",
        text: "Each source must be an actual public HTTPS page URL.",
      });
      return;
    }
    setNotice(null);
    setCurrentAnswer(null);
    const input: ResearchInput = {
      question: trimmedQuestion,
      country,
      sourceUrls: sourceUrls.map(url => url.trim()).filter(Boolean),
    };
    try {
      const answer = await answerMutation.mutateAsync(input);
      onAnswer(answer);
    } catch (error) {
      setNotice({
        tone: "error",
        text:
          error instanceof Error
            ? error.message
            : "The live research request could not be completed. Your question is still here to retry.",
      });
    }
  };

  const usePrompt = (prompt: string) => {
    setQuestion(prompt);
    setNotice(null);
  };

  return (
    <>
      <section
        className="research-composer-panel"
        aria-labelledby="research-composer-title"
      >
        <div className="research-section-kicker">
          <span>01</span> Ask the public web
        </div>
        <div className="research-composer-heading">
          <div>
            <h1 id="research-composer-title">
              A clear answer starts with a bounded question.
            </h1>
            <p>
              Search public sources for reviewable excerpts across the US and
              India. CareOps shows only text the server retrieved and verified
              against the source.
            </p>
          </div>
          <div
            className="research-composer-stamp"
            aria-label="No sign-in required"
          >
            <ShieldCheck size={17} />
            <span>
              No sign-in
              <br />
              required
            </span>
          </div>
        </div>

        <form onSubmit={submit} className="research-form" noValidate>
          <div className="research-field">
            <div className="research-label-row">
              <label htmlFor="research-question">Research question</label>
              <span className="research-char-count">
                {question.length} / 600
              </span>
            </div>
            <textarea
              id="research-question"
              name="question"
              minLength={10}
              maxLength={600}
              value={question}
              onChange={event => setQuestion(event.target.value)}
              placeholder="What public requirement, filing, or guidance should the team verify?"
              aria-describedby="research-question-help research-question-error"
              required
            />
            <div id="research-question-help" className="research-field-help">
              Use a specific public business, regulatory, or company question.
              Do not include PHI or patient-identifying details.
            </div>
            {questionTooShort && (
              <div
                id="research-question-error"
                className="research-inline-error"
                role="alert"
              >
                Add {10 - trimmedQuestion.length} more character
                {10 - trimmedQuestion.length === 1 ? "" : "s"} to submit.
              </div>
            )}
          </div>

          <fieldset className="research-field research-country-field">
            <legend>Country scope</legend>
            <div className="research-country-options">
              {(["BOTH", "US", "IN"] as ResearchCountry[]).map(option => (
                <label
                  className={`research-country-option${country === option ? " selected" : ""}`}
                  key={option}
                >
                  <input
                    type="radio"
                    name="country"
                    value={option}
                    checked={country === option}
                    onChange={() => setCountry(option)}
                  />
                  <span>
                    {option === "BOTH"
                      ? "US + India"
                      : option === "US"
                        ? "United States"
                        : "India"}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="research-field">
            <div className="research-label-row">
              <label htmlFor="research-source-0">
                Optional public source URLs
              </label>
              <span className="research-optional">Up to 2</span>
            </div>
            <p className="research-field-help research-source-help">
              Add direct public HTTPS pages when you already know where to look.
              This uses direct-source mode and does not request AI search.
            </p>
            <div className="research-source-inputs">
              {sourceUrls.map((url, index) => (
                <div
                  className="research-source-input-row"
                  key={`source-${index}`}
                >
                  <Link2 size={15} aria-hidden="true" />
                  <input
                    id={`research-source-${index}`}
                    type="url"
                    inputMode="url"
                    value={url}
                    onChange={event =>
                      setSourceUrls(current =>
                        current.map((item, itemIndex) =>
                          itemIndex === index ? event.target.value : item
                        )
                      )
                    }
                    placeholder="Paste an actual public HTTPS page URL"
                    aria-invalid={Boolean(
                      url.trim() && !isPublicHttps(url.trim())
                    )}
                  />
                  {sourceUrls.length > 1 && (
                    <button
                      type="button"
                      className="research-remove-source"
                      aria-label={`Remove source ${index + 1}`}
                      onClick={() =>
                        setSourceUrls(current =>
                          current.filter((_, itemIndex) => itemIndex !== index)
                        )
                      }
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              ))}
            </div>
            {sourceUrls.length < 2 && (
              <button
                className="research-add-source"
                type="button"
                onClick={() => setSourceUrls(current => [...current, ""])}
              >
                <Plus size={14} /> Add another source
              </button>
            )}
            {invalidSource && (
              <div className="research-inline-error" role="alert">
                Only public HTTPS URLs are accepted. Remove or correct the
                highlighted source.
              </div>
            )}
          </div>

          {notice && (
            <div
              className={`research-notice ${notice.tone}`}
              role={notice.tone === "error" ? "alert" : "status"}
            >
              {notice.tone === "error" ? (
                <CircleAlert size={16} />
              ) : (
                <ShieldCheck size={16} />
              )}
              <span>{notice.text}</span>
            </div>
          )}
          <div className="research-submit-row">
            <button
              className="research-submit"
              type="submit"
              disabled={!canSubmit}
            >
              {answerMutation.isPending ? (
                <>
                  <Loader2 size={16} className="research-spin" /> Live request
                  pending
                </>
              ) : (
                <>
                  <Search size={16} /> Search public sources
                </>
              )}
            </button>
            <span className="research-submit-note">
              One request per submit · no automatic retry
            </span>
          </div>
        </form>
      </section>

      <section
        className="research-prompts"
        aria-labelledby="research-prompts-title"
      >
        <div>
          <div className="research-section-kicker">
            <span>02</span> Starting points
          </div>
          <h2 id="research-prompts-title">Question prompts</h2>
          <p>
            These only populate the composer. They never trigger a paid request.
          </p>
        </div>
        <div className="research-prompt-list">
          {questionPrompts.map((prompt, index) => (
            <button
              type="button"
              className="research-prompt"
              key={prompt}
              onClick={() => usePrompt(prompt)}
            >
              <span>0{index + 1}</span>
              <strong>{prompt}</strong>
              <ArrowUpRight size={15} />
            </button>
          ))}
        </div>
      </section>

      {answerMutation.isPending && (
        <div className="research-pending" role="status" aria-live="polite">
          <Loader2 size={16} className="research-spin" />
          <div>
            <strong>Live request pending</strong>
            <p>
              Waiting for the server to retrieve and verify public source text.
              No progress estimate is simulated.
            </p>
          </div>
        </div>
      )}
      {currentAnswer && <AnswerView answer={currentAnswer} />}
    </>
  );
}

function EvidenceCard({
  answer,
  index,
}: {
  answer: ResearchAnswer;
  index: number;
}) {
  const evidence = answer.evidence[index];
  return (
    <article className="research-evidence-card">
      <div className="research-evidence-head">
        <div className="research-evidence-index">
          {String(index + 1).padStart(2, "0")}
        </div>
        <div className="research-evidence-title">
          <span className="research-verified-label">
            <Check size={12} /> Exact source match
          </span>
          <h3>{evidence.title}</h3>
          <div className="research-source-line">
            <span>{evidence.domain || shortDomain(evidence.url)}</span>
            <span aria-hidden="true">·</span>
            <span>Retrieved {formatDate(evidence.retrievedAt)}</span>
          </div>
        </div>
      </div>
      <blockquote>{evidence.quote}</blockquote>
      <p className="research-context">{evidence.context}</p>
      <div className="research-evidence-meta">
        <div>
          <span>Source date</span>
          <strong>
            {evidence.sourceDate ??
              "Unknown (not established by this extractor)"}
          </strong>
        </div>
        <div>
          <span>Content hash</span>
          <strong className="research-hash">{evidence.contentHash}</strong>
        </div>
        <a
          href={evidence.url}
          target="_blank"
          rel="noreferrer"
          className="research-source-link"
        >
          Open exact source <ExternalLink size={13} />
        </a>
      </div>
    </article>
  );
}

function AnswerView({ answer }: { answer: ResearchAnswer }) {
  const verified = answer.status === "verified-excerpts";
  return (
    <section
      className="research-answer"
      aria-labelledby="research-answer-title"
    >
      <div className="research-answer-top">
        <div>
          <div className="research-section-kicker">
            <span>03</span> Evidence notebook
          </div>
          <h2 id="research-answer-title">
            {verified ? "Verified excerpts" : "No verified answer"}
          </h2>
          <p className="research-answer-question">{answer.question}</p>
        </div>
        <div
          className={`research-status-badge ${verified ? "verified" : "unverified"}`}
        >
          <span className="research-status-dot" />
          {answer.status}
        </div>
      </div>
      <div className="research-answer-meta">
        <span>
          <Clock3 size={14} /> Completed {formatDate(answer.completedAt)}
        </span>
        <span>
          Requested scope:{" "}
          {answer.country === "IN"
            ? "India"
            : answer.country === "US"
              ? "United States"
              : "US + India"}
          ; source jurisdiction not verified
        </span>
        <span>
          <Globe2 size={14} />{" "}
          {answer.mode === "direct-source"
            ? "Direct source mode"
            : "Live search mode"}
        </span>
      </div>
      {answer.message && (
        <div className={`research-answer-message ${verified ? "" : "warning"}`}>
          <CircleAlert size={16} />
          <span>{answer.message}</span>
        </div>
      )}
      {verified ? (
        <div className="research-evidence-list">
          {answer.evidence.map((_, index) => (
            <EvidenceCard
              key={answer.evidence[index].id}
              answer={answer}
              index={index}
            />
          ))}
        </div>
      ) : (
        <div className="research-no-answer">
          <AlertTriangle size={19} />
          <div>
            <strong>There is no verified excerpt to display.</strong>
            <p>
              CareOps does not invent a fallback answer. Refine the question,
              provide a different public HTTPS source, or resubmit later.
            </p>
          </div>
        </div>
      )}
      {(answer.warnings.length > 0 || answer.rejectedSources.length > 0) && (
        <div className="research-review-notes">
          <div className="research-review-head">
            <AlertTriangle size={16} />
            <h3>Review notes</h3>
          </div>
          {answer.warnings.length > 0 && (
            <div className="research-warning-list">
              <span className="research-note-label">Warnings</span>
              {answer.warnings.map((warning, index) => (
                <p key={`${warning}-${index}`}>{warning}</p>
              ))}
            </div>
          )}
          {answer.rejectedSources.length > 0 && (
            <div className="research-rejected-list">
              <span className="research-note-label">
                Rejected source{answer.rejectedSources.length === 1 ? "" : "s"}
              </span>
              {answer.rejectedSources.map(source => (
                <div
                  className="research-rejected-card"
                  key={`${source.url}-${source.reason}`}
                >
                  <span>Unverified candidate URL: {source.url}</span>
                  <span>{source.reason}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      <div className="research-answer-footer">
        <div>
          <span>Model</span>
          <strong>
            {answer.model ??
              (answer.mode === "direct-source"
                ? "No model call"
                : "Not reported by provider")}
          </strong>
          <span>Prompt {answer.promptVersion || "Not returned by server"}</span>
        </div>
        <div className="research-downloads">
          <button
            className="research-secondary-button"
            type="button"
            onClick={() => downloadAnswer(answer, "md")}
          >
            <Download size={14} /> Markdown
          </button>
          <button
            className="research-secondary-button"
            type="button"
            onClick={() => downloadAnswer(answer, "json")}
          >
            <FileJson size={14} /> JSON
          </button>
        </div>
      </div>
    </section>
  );
}

function ResearchPage({
  history,
  onAnswer,
  currentAnswer,
  setCurrentAnswer,
}: {
  history: ResearchAnswer[];
  onAnswer: (answer: ResearchAnswer) => void;
  currentAnswer: ResearchAnswer | null;
  setCurrentAnswer: (answer: ResearchAnswer | null) => void;
}) {
  return (
    <div className="research-page">
      <div className="research-intro">
        <div>
          <div className="research-eyebrow">
            <span className="research-eyebrow-line" /> PUBLIC, EXTRACTIVE
            RESEARCH
          </div>
          <h1>Find the source before you change the workflow.</h1>
          <p>
            Ask one bounded question, then review the exact public text behind
            the answer. Built for business and regulatory research—not patient
            records or clinical decisions.
          </p>
        </div>
        <div className="research-intro-aside">
          <span>Session answers</span>
          <strong>{history.length.toString().padStart(2, "0")}</strong>
          <small>retained in this tab only</small>
        </div>
      </div>
      <div className="research-layout">
        <div className="research-reading-column">
          <Composer
            onAnswer={onAnswer}
            currentAnswer={currentAnswer}
            setCurrentAnswer={setCurrentAnswer}
          />
        </div>
        <aside className="research-rail">
          <div className="research-rail-card">
            <div className="research-rail-kicker">Reading rule</div>
            <h2>Evidence first, interpretation second.</h2>
            <p>
              Quotations are shown with their exact URL, retrieval time, and
              content hash. Verification proves provenance; it does not
              guarantee truth or applicability.
            </p>
          </div>
          <div className="research-rail-card research-rail-list">
            <div className="research-rail-kicker">Scope guardrails</div>
            <div>
              <Check size={14} /> Public business and regulatory sources
            </div>
            <div>
              <Check size={14} /> US and India coverage
            </div>
            <div>
              <Check size={14} /> No PHI or private portals
            </div>
            <div>
              <Check size={14} /> No invented fallback findings
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function PolicyPage() {
  return (
    <div className="research-page research-subpage">
      <div className="research-subpage-heading">
        <div className="research-eyebrow">
          <span className="research-eyebrow-line" /> SOURCE POLICY
        </div>
        <h1>Bounded search, visible limits.</h1>
        <p>
          CareOps is designed to make provenance inspectable. It is not a
          guarantee of comprehensive coverage, truth, or regulatory
          applicability.
        </p>
      </div>
      <div className="research-policy-grid">
        <section className="research-policy-card">
          <div className="research-policy-number">01</div>
          <h2>What can be retrieved</h2>
          <p>
            Public HTTPS pages that expose HTML or plain text. Direct-source
            mode accepts up to two public HTTPS URLs and does not request AI
            search.
          </p>
          <ul>
            <li>Public pages only; no login, cookies, or protected portals.</li>
            <li>
              HTML and plain text only; no PDF-only, scanned, or script-only
              pages.
            </li>
            <li>
              Requests are bounded by server-side network, size, timeout, and
              redirect checks.
            </li>
          </ul>
        </section>
        <section className="research-policy-card">
          <div className="research-policy-number">02</div>
          <h2>What the answer means</h2>
          <p>
            Verified excerpts are quotations that matched text freshly retrieved
            by the server. Each card retains the exact URL, domain, retrieval
            timestamp, content hash, and source date when available.
          </p>
          <ul>
            <li>Unknown source dates are shown explicitly.</li>
            <li>
              Rejected and unreachable sources remain visible as review notes.
            </li>
            <li>
              Quotes do not guarantee truth, completeness, or applicability to
              your situation.
            </li>
          </ul>
        </section>
        <section className="research-policy-card">
          <div className="research-policy-number">03</div>
          <h2>What will not happen</h2>
          <p>
            No PHI, patient-identifying details, or payer credentials belong in
            this workspace. Missing evidence is shown as no verified
            answer—never as a fabricated fact, metric, company record, or
            citation.
          </p>
          <ul>
            <li>No automatic completion retry after a paid search request.</li>
            <li>No AI paraphrase in place of the source quotation.</li>
            <li>No claim of comprehensive web coverage.</li>
          </ul>
        </section>
        <section className="research-policy-card research-policy-card-wide">
          <div className="research-policy-number">04</div>
          <h2>Usage and billing note</h2>
          <p>
            Live model-assisted search uses the owner's monthly AI allowance
            first, then paid Webdev balance. No dollar estimate, automatic
            recharge, or publication is configured here.
          </p>
          <div className="research-ceiling-row">
            <div>
              <span>Whole app · UTC day</span>
              <strong>20 research attempts</strong>
            </div>
            <div>
              <span>Per connection · UTC hour</span>
              <strong>4 research attempts</strong>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function HistoryPage({
  history,
  selectedAnswer,
  openAnswer,
  clearHistory,
}: {
  history: ResearchAnswer[];
  selectedAnswer: ResearchAnswer | null;
  openAnswer: (answer: ResearchAnswer) => void;
  clearHistory: () => void;
}) {
  return (
    <div className="research-page research-subpage">
      <div className="research-subpage-heading research-history-heading">
        <div>
          <div className="research-eyebrow">
            <span className="research-eyebrow-line" /> THIS SESSION
          </div>
          <h1>Recent research, kept close.</h1>
          <p>
            Only answers returned in this component session appear here.
            Historical answers are not freshly revalidated until you submit the
            question again.
          </p>
        </div>
        {history.length > 0 && (
          <button
            className="research-secondary-button"
            type="button"
            onClick={clearHistory}
          >
            <Trash2 size={14} /> Clear session
          </button>
        )}
      </div>
      {history.length === 0 ? (
        <div className="research-empty">
          <History size={21} />
          <h2>No returned answers yet</h2>
          <p>
            Submit one live public-web question and its actual response will be
            retained here, up to the latest 12.
          </p>
          <Link href="/" className="research-submit research-empty-button">
            Start research <ArrowUpRight size={15} />
          </Link>
        </div>
      ) : (
        <div className="research-history-layout">
          <div className="research-history-list" aria-label="Session history">
            {history.map(answer => (
              <button
                className={`research-history-item${selectedAnswer?.id === answer.id ? " selected" : ""}`}
                key={answer.id}
                type="button"
                onClick={() => openAnswer(answer)}
              >
                <span
                  className={`research-history-status ${answer.status === "verified-excerpts" ? "verified" : "unverified"}`}
                />{" "}
                <span className="research-history-copy">
                  <strong>{answer.question}</strong>
                  <small>
                    {formatDate(answer.completedAt)} · Requested scope{" "}
                    {answer.country} · {answer.status}
                  </small>
                </span>
                <ChevronRight size={16} />
              </button>
            ))}
          </div>
          {selectedAnswer ? (
            <AnswerView answer={selectedAnswer} />
          ) : (
            <div className="research-history-placeholder">
              <FileText size={20} />
              <p>
                Select a returned answer to inspect its evidence and download
                the exact response.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function SetupPage() {
  return (
    <div className="research-page research-subpage">
      <div className="research-subpage-heading">
        <div className="research-eyebrow">
          <span className="research-eyebrow-line" /> SIGN-IN LATER
        </div>
        <h1>Provisioning belongs in a separate step.</h1>
        <p>
          This public research surface does not require an account. Email
          sign-in setup is deferred so the operational access path can be
          configured deliberately.
        </p>
      </div>
      <div className="research-setup-card">
        <div className="research-setup-mark">
          <ShieldCheck size={22} />
        </div>
        <div>
          <h2>Email provisioning is deferred</h2>
          <p>
            Existing OAuth is preserved, but operational pages remain disabled
            in this public research increment. Follow the onboarding note when
            sign-in and authorized workspace membership are ready to be
            configured.
          </p>
          <a
            className="research-secondary-button research-doc-link"
            href="/onboarding/sign-in-setup.md"
          >
            <FileText size={14} /> Open sign-in setup note{" "}
            <ExternalLink size={13} />
          </a>
        </div>
      </div>
      <div className="research-setup-grid">
        <div>
          <span className="research-note-label">Current access</span>
          <strong>Public research only</strong>
          <p>No auth hooks or tenant membership checks are used here.</p>
        </div>
        <div>
          <span className="research-note-label">Operational pages</span>
          <strong>Disabled for this increment</strong>
          <p>Do not infer access or identity from the research screen.</p>
        </div>
        <div>
          <span className="research-note-label">Next step</span>
          <strong>Separate sign-in setup</strong>
          <p>
            Email provisioning and authorized membership belong in onboarding.
          </p>
        </div>
      </div>
    </div>
  );
}

export default function ResearchWorkspace({ page }: ResearchWorkspaceProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [history, setHistory] = useState<ResearchAnswer[]>([]);
  const [currentAnswer, setCurrentAnswer] = useState<ResearchAnswer | null>(
    null
  );
  const [selectedHistoryAnswer, setSelectedHistoryAnswer] =
    useState<ResearchAnswer | null>(null);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [page]);

  const answerHistory = useMemo(() => history.slice(0, 12), [history]);
  const recordAnswer = (answer: ResearchAnswer) => {
    setCurrentAnswer(answer);
    setSelectedHistoryAnswer(answer);
    setHistory(previous =>
      [answer, ...previous.filter(item => item.id !== answer.id)].slice(0, 12)
    );
  };
  const openHistoryAnswer = (answer: ResearchAnswer) => {
    setSelectedHistoryAnswer(answer);
    setCurrentAnswer(answer);
  };
  const clearHistory = () => {
    setHistory([]);
    setSelectedHistoryAnswer(null);
    setCurrentAnswer(null);
  };

  return (
    <div className="research-app">
      <Sidebar
        page={page}
        open={mobileOpen}
        close={() => setMobileOpen(false)}
      />
      <div className="research-shell">
        <TopBar
          page={page}
          openMenu={() => setMobileOpen(true)}
          mobileOpen={mobileOpen}
        />
        <main className="research-main" id="main-content">
          {page === "research" && (
            <ResearchPage
              history={answerHistory}
              onAnswer={recordAnswer}
              currentAnswer={currentAnswer}
              setCurrentAnswer={setCurrentAnswer}
            />
          )}
          {page === "sources" && <PolicyPage />}
          {page === "history" && (
            <HistoryPage
              history={answerHistory}
              selectedAnswer={selectedHistoryAnswer}
              openAnswer={openHistoryAnswer}
              clearHistory={clearHistory}
            />
          )}
          {page === "setup" && <SetupPage />}
        </main>
        <footer className="research-footer">
          <span>CareOps · Evidence-led public research</span>
          <span>Live-source limits apply to every request</span>
        </footer>
      </div>
    </div>
  );
}
