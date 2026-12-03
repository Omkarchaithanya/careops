import { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Bookmark,
  Check,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  FileJson,
  FileSearch,
  Fingerprint,
  GitCompareArrows,
  Globe2,
  Quote,
  ShieldCheck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { ResearchAnswer, VerifiedEvidence } from "@shared/research";
import { researchAnswerForExport } from "@shared/research";
import { industryLabel } from "@shared/industries";
import {
  answerAsMarkdown,
  evidenceCitation,
  exportFileName,
  formatDate,
  scopeLabel,
} from "./workspace-utils";

export function downloadData(body: string, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
async function copyText(value: string, label: string) {
  try {
    await navigator.clipboard.writeText(value);
    toast.success(`${label} copied`);
  } catch {
    toast.error(
      "Clipboard access is unavailable. Use the Markdown or JSON download instead."
    );
  }
}

export function EvidenceCard({
  evidence,
  index,
}: {
  evidence: VerifiedEvidence;
  index: number;
}) {
  return (
    <article className="evidence-card">
      <div className="evidence-card-heading">
        <span className="source-number">
          {String(index + 1).padStart(2, "0")}
        </span>
        <div>
          <span className="evidence-domain">
            <Globe2 size={13} />
            {evidence.domain}
          </span>
          <h3>{evidence.title}</h3>
        </div>
        <span className="match-label">
          <Check size={13} />{" "}
          {evidence.verification === "direct-source-extract"
            ? "Direct source extract"
            : "Exact source match"}
        </span>
      </div>
      <blockquote>
        <Quote size={19} aria-hidden="true" />
        <p>{evidence.quote}</p>
      </blockquote>
      <div className="evidence-actions">
        <a
          href={evidence.url}
          target="_blank"
          rel="noreferrer"
          className="source-link"
        >
          Open source <ExternalLink size={13} />
        </a>
        <span className="evidence-retrieved">
          Retrieved {formatDate(evidence.retrievedAt)}
        </span>
        <button
          className="icon-button"
          type="button"
          aria-label={`Copy quotation from ${evidence.title}`}
          title="Copy exact quotation"
          onClick={() => copyText(evidence.quote, "Quotation")}
        >
          <Copy size={15} />
        </button>
        <button
          className="citation-button"
          type="button"
          onClick={() => copyText(evidenceCitation(evidence), "Citation")}
        >
          Copy citation
        </button>
      </div>
      <details className="provenance">
        <summary>
          <Fingerprint size={14} /> Source context & provenance{" "}
          <ChevronDown size={14} />
        </summary>
        <div className="provenance-body">
          <p>{evidence.context}</p>
          <dl>
            <div>
              <dt>Exact source URL</dt>
              <dd>
                <a href={evidence.url} target="_blank" rel="noreferrer">
                  {evidence.url}
                </a>
              </dd>
            </div>
            <div>
              <dt>Publication date</dt>
              <dd>
                {evidence.sourceDate ??
                  "Unknown — not established by the extractor"}
              </dd>
            </div>
            <div>
              <dt>Retrieved</dt>
              <dd>{evidence.retrievedAt}</dd>
            </div>
            <div>
              <dt>Verification</dt>
              <dd>{evidence.verification}</dd>
            </div>
            <div>
              <dt>Extracted-text SHA-256</dt>
              <dd className="hash-value">{evidence.contentHash}</dd>
            </div>
          </dl>
        </div>
      </details>
    </article>
  );
}

export function AnswerView({
  answer,
  saved = false,
  onSave,
}: {
  answer: ResearchAnswer;
  saved?: boolean;
  onSave?: () => void;
}) {
  const [tab, setTab] = useState<"evidence" | "notes">("evidence");
  const [domain, setDomain] = useState("ALL");
  const domains = [...new Set(answer.evidence.map(e => e.domain))];
  const filtered = answer.evidence.filter(
    e => domain === "ALL" || domain === e.domain
  );
  const noteCount = answer.warnings.length + answer.rejectedSources.length;
  const verified = answer.status === "verified-excerpts";
  const download = (format: "md" | "json") => {
    try {
      downloadData(
        format === "md"
          ? answerAsMarkdown(answer)
          : JSON.stringify(researchAnswerForExport(answer), null, 2),
        exportFileName(answer, format),
        format === "md"
          ? "text/markdown;charset=utf-8"
          : "application/json;charset=utf-8"
      );
    } catch {
      toast.error("The download could not be prepared.");
    }
  };
  return (
    <section
      className="answer-view"
      aria-label={`Evidence for ${answer.question}`}
    >
      <div className="answer-heading">
        <div>
          <span className="eyeline">EVIDENCE NOTEBOOK</span>
          <h2>
            {verified
              ? "Here’s what the sources say."
              : "No verified evidence. No guesswork."}
          </h2>
          <p className="answer-question">{answer.question}</p>
        </div>
        {onSave && (
          <button
            type="button"
            className={`icon-button bookmark-action ${saved ? "is-saved" : ""}`}
            aria-label={
              saved ? "Unsave this answer" : "Save this answer in this session"
            }
            aria-pressed={saved}
            onClick={onSave}
          >
            <Bookmark size={19} fill={saved ? "currentColor" : "none"} />
          </button>
        )}
      </div>
      <div className="answer-summary">
        <span className={`status-pill ${verified ? "verified" : "unverified"}`}>
          <span className="status-point" />
          {answer.evidence.length} verified excerpt
          {answer.evidence.length === 1 ? "" : "s"}
        </span>
        <span>{scopeLabel(answer.country)} requested</span>
        <span>{industryLabel(answer.industry)}</span>
        <span>
          {answer.mode === "direct-source"
            ? "Direct source inspection"
            : "Live web search"}
        </span>
        <span>{formatDate(answer.completedAt)}</span>
      </div>
      <p className="answer-boundary">
        Requested industry is not verified source classification. Requested
        scope is not verified source jurisdiction. A BOTH request does not
        guarantee both-market coverage. Historical results retain their original
        retrieval times.
      </p>
      {answer.message && (
        <p className={`answer-message ${verified ? "" : "unverified"}`}>
          <ShieldCheck size={16} />
          {answer.message}
        </p>
      )}
      <div className="evidence-toolbar">
        <div className="view-switch" role="group" aria-label="Evidence view">
          <button
            type="button"
            aria-pressed={tab === "evidence"}
            onClick={() => setTab("evidence")}
          >
            Evidence <span>{answer.evidence.length}</span>
          </button>
          <button
            type="button"
            aria-pressed={tab === "notes"}
            onClick={() => setTab("notes")}
          >
            Review notes <span>{noteCount}</span>
          </button>
        </div>
        {tab === "evidence" && domains.length > 1 && (
          <select
            aria-label="Filter evidence by source domain"
            value={domain}
            onChange={e => setDomain(e.target.value)}
          >
            <option value="ALL">All sources</option>
            {domains.map(d => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        )}
      </div>
      {tab === "evidence" ? (
        <div className="evidence-stack">
          {verified && answer.evidence.length ? (
            filtered.map(e => (
              <EvidenceCard
                key={e.id}
                evidence={e}
                index={answer.evidence.indexOf(e)}
              />
            ))
          ) : (
            <div className="empty-evidence">
              <FileSearch size={30} />
              <h3>No quotation passed verification.</h3>
              <p>
                Try a more specific question or a different public HTML source.
                CareOps will not invent a fallback.
              </p>
            </div>
          )}
        </div>
      ) : (
        <div className="review-panel">
          <h3>
            <AlertTriangle size={17} /> Notes for human review
          </h3>
          {noteCount === 0 && (
            <p>
              No additional review notes were returned. Source matching still
              does not guarantee truth or applicability.
            </p>
          )}
          {answer.warnings.map((warning, i) => (
            <p className="warning-note" key={i}>
              {warning}
            </p>
          ))}
          {answer.rejectedSources.map((source, i) => (
            <div className="rejected-source" key={i}>
              <strong>Unverified candidate — not a citation</strong>
              <code>{source.url}</code>
              <p>{source.reason}</p>
            </div>
          ))}
        </div>
      )}
      <div className="answer-export">
        <div>
          <span>Research record</span>
          <strong>
            {answer.mode === "direct-source"
              ? "No model call"
              : (answer.model ?? "Model not reported")}
          </strong>
          <small>Prompt: {answer.promptVersion || "Not reported"}</small>
        </div>
        <div className="button-row">
          <button
            type="button"
            className="secondary-button"
            onClick={() =>
              copyText(
                answer.evidence.map(evidenceCitation).join("\n\n"),
                "Verified citations"
              )
            }
            disabled={!answer.evidence.length}
          >
            <Copy size={14} /> Copy citations
          </button>
          <button
            type="button"
            className="secondary-button"
            onClick={() => download("md")}
          >
            <Download size={14} /> Markdown
          </button>
          <button
            type="button"
            className="secondary-button"
            onClick={() => download("json")}
          >
            <FileJson size={14} /> JSON
          </button>
        </div>
      </div>
    </section>
  );
}

export function EmptyEvidence() {
  return (
    <section className="evidence-empty-desk">
      <span className="empty-desk-icon">
        <FileSearch size={24} />
      </span>
      <div>
        <span className="eyeline">EVIDENCE APPEARS HERE</span>
        <h2>A source behind every answer.</h2>
        <p>
          Start your research to see verified quotations, inspect their context,
          and keep the evidence that matters. No sample results. No invented
          answers.
        </p>
      </div>
      <div className="evidence-empty-steps">
        <span>
          <SearchGlyph /> Ask
        </span>
        <ArrowRight size={13} />
        <span>
          <ShieldCheck size={15} /> Verify
        </span>
        <ArrowRight size={13} />
        <span>
          <Bookmark size={15} /> Keep
        </span>
      </div>
    </section>
  );
}
function SearchGlyph() {
  return <FileSearch size={15} />;
}

export function ComparisonView({
  answers,
  onClose,
}: {
  answers: ResearchAnswer[];
  onClose: () => void;
}) {
  return (
    <section className="comparison-view">
      <div className="section-heading">
        <div>
          <span className="eyeline">SIDE BY SIDE</span>
          <h2>
            <GitCompareArrows size={22} /> Compare the evidence, not
            assumptions.
          </h2>
        </div>
        <button
          type="button"
          className="icon-button"
          aria-label="Close comparison"
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>
      <div className="notice">
        Only the selected actual answers are shown. Requested scope is not
        verified jurisdiction. Dates are original; this view does not re-search,
        reconcile differences, or decide which source is correct.
      </div>
      <div className="comparison-columns">
        {answers.map(answer => (
          <div className="comparison-column" key={answer.id}>
            <div className="comparison-question">
              <span className="soft-badge">
                {scopeLabel(answer.country)} requested
              </span>
              <h3>{answer.question}</h3>
              <p>
                {answer.evidence.length} verified excerpts ·{" "}
                {formatDate(answer.completedAt)}
              </p>
            </div>
            <AnswerView key={answer.id} answer={answer} />
          </div>
        ))}
      </div>
    </section>
  );
}
