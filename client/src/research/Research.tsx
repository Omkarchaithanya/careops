import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  BriefcaseBusiness,
  Clock3,
  Globe2,
  Layers3,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";
import type { ResearchAnswer } from "@shared/research";
import type { PlanningAction } from "@shared/planning-contract";
import type { WorkItem } from "@shared/planning";
import { setBrowserCsrfToken } from "@/lib/browser-csrf";
import type {
  ServicePack,
  WorkCreateIntent,
} from "../operations/service-packs";
import WorkspaceShell from "./WorkspaceShell";
import ResearchComposer, {
  validateDraft,
  type ResearchAccessState,
  type ResearchReadinessState,
} from "./ResearchComposer";
import { AnswerView, ComparisonView, EmptyEvidence } from "./EvidenceView";
import {
  emptyDraft,
  type ResearchDraft,
  type WorkspacePage,
} from "./workspace-types";
import {
  formatDate,
  retainAnswer,
  scopeLabel,
  toggleCompare,
} from "./workspace-utils";
import "./research.css";
import "./expansion.css";

const SessionPage = lazy(() => import("./SessionPage"));
const IndustriesPage = lazy(() =>
  import("../operations/OperationsRoutes").then(m => ({
    default: m.ServicePlaybooksPage,
  }))
);
const WorkPage = lazy(() =>
  import("../operations/OperationsRoutes").then(m => ({
    default: m.WorkQueuePage,
  }))
);
const PolicyPage = lazy(() =>
  import("./InformationPages").then(m => ({ default: m.PolicyPage }))
);
const SetupPage = lazy(() =>
  import("./InformationPages").then(m => ({ default: m.SetupPage }))
);

export interface ResearchWorkspaceProps {
  page: WorkspacePage;
}

type PlanningAggregate = { revision: number; items: WorkItem[] };

function isConflict(error: unknown): boolean {
  return (
    (error as { data?: { code?: string } } | null)?.data?.code === "CONFLICT" ||
    (error instanceof Error && /conflict|stale revision/i.test(error.message))
  );
}
function initialDensity(): "comfortable" | "compact" {
  try {
    return localStorage.getItem("careops-density") === "compact"
      ? "compact"
      : "comfortable";
  } catch {
    return "comfortable";
  }
}

export default function ResearchWorkspace({ page }: ResearchWorkspaceProps) {
  const [, navigate] = useLocation();
  const [draft, setDraft] = useState<ResearchDraft>(emptyDraft);
  const [history, setHistory] = useState<ResearchAnswer[]>([]);
  const [current, setCurrent] = useState<ResearchAnswer | null>(null);
  const [selected, setSelected] = useState<ResearchAnswer | null>(null);
  const [workIntent, setWorkIntent] = useState<WorkCreateIntent | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [density, setDensity] = useState(initialDensity);
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [undo, setUndo] = useState<{
    history: ResearchAnswer[];
    savedIds: string[];
    compareIds: string[];
    current: ResearchAnswer | null;
    selected: ResearchAnswer | null;
  } | null>(null);
  const mutation = trpc.research.answer.useMutation();
  const auth = useAuth();
  const planningScope = auth.user?.id ? { scope: auth.user.id } : undefined;
  const accessQuery = trpc.auth.access.useQuery(planningScope, {
    retry: false,
    refetchInterval: 5 * 60 * 1000,
    refetchOnWindowFocus: true,
  });
  const readinessQuery = trpc.readiness.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: true,
  });
  const planningQuery = trpc.planning.get.useQuery(planningScope, {
    enabled: Boolean(auth.isAuthenticated),
    retry: false,
    refetchOnWindowFocus: true,
  });
  const planningCommand = trpc.planning.command.useMutation();
  const utils = trpc.useUtils();
  const inflight = useRef(false);
  const planningInflight = useRef(false);
  const previousPage = useRef(page);

  useEffect(() => {
    const token =
      auth.isAuthenticated && !accessQuery.error
        ? (accessQuery.data?.csrfToken ?? null)
        : null;
    setBrowserCsrfToken(token);
  }, [
    auth.isAuthenticated,
    auth.user?.id,
    accessQuery.data?.csrfToken,
    accessQuery.error,
  ]);

  useEffect(() => {
    if (previousPage.current !== page) {
      previousPage.current = page;
      setCompareOpen(false);
      const id = window.setTimeout(
        () => document.getElementById("main-content")?.focus(),
        40
      );
      return () => window.clearTimeout(id);
    }
  }, [page]);
  useEffect(() => {
    try {
      localStorage.setItem("careops-density", density);
    } catch {
      /* Preferences remain usable in memory. */
    }
  }, [density]);
  useEffect(() => {
    if (!mutation.isPending || !startedAt) return;
    const tick = () =>
      setElapsed(
        Math.max(0, Math.floor((Date.now() - Date.parse(startedAt)) / 1000))
      );
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [mutation.isPending, startedAt]);

  const access = (
    auth.isAuthenticated && !accessQuery.error
      ? (accessQuery.data ?? null)
      : null
  ) as ResearchAccessState | null;
  const readiness = (
    !readinessQuery.error ? (readinessQuery.data ?? null) : null
  ) as ResearchReadinessState | null;
  const planning = (
    auth.isAuthenticated &&
    !auth.loading &&
    !planningQuery.error &&
    !planningQuery.isLoading
      ? (planningQuery.data ?? null)
      : null
  ) as PlanningAggregate | null;

  const planningCommandForPage = async (
    action: PlanningAction
  ): Promise<PlanningAggregate> => {
    if (planningInflight.current) {
      throw new Error("A planning update is already in progress.");
    }
    if (!planning) {
      throw new Error(
        "Planning is still loading. Retry when the queue is ready."
      );
    }
    planningInflight.current = true;
    try {
      const latestAccess = await accessQuery.refetch();
      if (
        latestAccess.error ||
        !latestAccess.data?.signedIn ||
        !latestAccess.data.csrfToken
      )
        throw new Error(
          "Planning access could not be refreshed. Sign in and retry; your draft is preserved."
        );
      setBrowserCsrfToken(latestAccess.data?.csrfToken ?? null);
      const aggregate = (await planningCommand.mutateAsync({
        scope: planningScope?.scope,
        revision: planning.revision,
        action,
      })) as PlanningAggregate;
      utils.planning.get.setData(planningScope, aggregate);
      return aggregate;
    } catch (cause) {
      if (isConflict(cause)) {
        await utils.planning.get.invalidate(planningScope);
        throw new Error(
          "This queue changed elsewhere. We refreshed it; review your draft and try again."
        );
      }
      throw cause;
    } finally {
      planningInflight.current = false;
      void utils.auth.access.invalidate();
    }
  };

  const submit = async () => {
    if (inflight.current) return;
    inflight.current = true;
    try {
      const submittedDraft: ResearchDraft = {
        ...draft,
        sourceUrls: [...draft.sourceUrls],
      };
      const input = {
        question: submittedDraft.question.trim(),
        country: submittedDraft.country,
        industry: submittedDraft.industry ?? "healthcare",
        sourceUrls:
          submittedDraft.mode === "direct"
            ? submittedDraft.sourceUrls.map(u => u.trim()).filter(Boolean)
            : [],
      };
      if (auth.loading || accessQuery.isLoading || readinessQuery.isLoading) {
        setError(
          "Access and readiness are still loading. Please try again shortly."
        );
        return;
      }
      let latestAccess: Awaited<ReturnType<typeof accessQuery.refetch>>;
      try {
        latestAccess = await accessQuery.refetch();
      } catch (cause) {
        setBrowserCsrfToken(null);
        setError(
          cause instanceof Error
            ? cause.message
            : "Access could not be refreshed. Your draft is still here; retry when ready."
        );
        return;
      }
      if (latestAccess.error) {
        setBrowserCsrfToken(null);
        setError(
          "Access could not be refreshed. Your draft is still here; retry when ready."
        );
        return;
      }
      setBrowserCsrfToken(latestAccess.data?.csrfToken ?? null);
      const currentAccess = latestAccess.data;
      if (!currentAccess?.signedIn) {
        setError(
          "Sign in with Manus to run research. No second login is required."
        );
        return;
      }
      if (!readiness || readiness.database.status !== "ready") {
        setError(
          `Research is unavailable because the database is not ready${
            readiness?.database.message
              ? `: ${readiness.database.message}`
              : "."
          }`
        );
        return;
      }
      if (submittedDraft.mode === "web" && !currentAccess.canSpend) {
        setError(
          "Web search requires an existing Manus owner/admin grant. Ask the owner to grant access; no first-user administrator is created."
        );
        return;
      }
      if (
        submittedDraft.mode === "web" &&
        readiness.search.status !== "ready"
      ) {
        setError(
          readiness.search.message || "Web search is currently unavailable."
        );
        return;
      }
      const validation = validateDraft(submittedDraft);
      if (validation) {
        setError(validation);
        return;
      }
      setError(null);
      setStartedAt(new Date().toISOString());
      setElapsed(0);
      const answer = await mutation.mutateAsync(input);
      setCurrent(answer);
      setSelected(answer);
      setHistory(previous => retainAnswer(previous, answer));
      setUndo(null);
      toast.success(
        answer.evidence.length
          ? "Source verification complete"
          : "Research complete: no verified excerpt",
        { description: "The actual response is available in This session." }
      );
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "The live request could not be completed. Your draft is still here; no answer was invented."
      );
      toast.error("Research could not complete", {
        description: "Your draft is preserved. Retry only when you choose.",
      });
    } finally {
      inflight.current = false;
      void utils.auth.access.invalidate();
    }
  };
  const openAnswer = (answer: ResearchAnswer) => {
    setSelected(answer);
    setCurrent(answer);
    setCompareOpen(false);
  };
  const saveAnswer = (id: string) =>
    setSavedIds(ids =>
      ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id]
    );
  const selectCompare = (id: string) => {
    const retainedIds = compareIds.filter(selectedId =>
      history.some(a => a.id === selectedId)
    );
    if (retainedIds.length === 2 && !retainedIds.includes(id)) {
      toast.info("Select up to two answers. Remove one to choose another.");
      return;
    }
    setCompareIds(toggleCompare(retainedIds, id));
  };
  const clear = () => {
    setUndo({ history, savedIds, compareIds, current, selected });
    setHistory([]);
    setCurrent(null);
    setSelected(null);
    setSavedIds([]);
    setCompareIds([]);
    setCompareOpen(false);
  };
  const restore = () => {
    if (!undo) return;
    setHistory(undo.history);
    setSavedIds(undo.savedIds);
    setCompareIds(undo.compareIds);
    setCurrent(undo.current);
    setSelected(undo.selected);
    setUndo(null);
  };
  const fresh = () => {
    if (inflight.current) return;
    setDraft(emptyDraft());
    setCurrent(null);
    setError(null);
    setCompareOpen(false);
    navigate("/");
    window.setTimeout(
      () => document.getElementById("research-question")?.focus(),
      50
    );
  };
  const actualSavedIds = savedIds.filter(id => history.some(a => a.id === id));
  const actualCompareIds = compareIds.filter(id =>
    history.some(a => a.id === id)
  );
  const comparison = actualCompareIds
    .map(id => history.find(a => a.id === id)!)
    .filter(Boolean);
  const prepareResearch = (pack: ServicePack) => {
    if (inflight.current) {
      toast.info(
        "Wait for the current research request before replacing its draft."
      );
      return;
    }
    setDraft(previous => ({
      ...previous,
      industry: pack.industry,
      question: pack.researchQuestion,
      mode: "web",
    }));
    setError(null);
    navigate("/");
    toast.success("Draft updated. Review it before submitting.");
  };
  const prepareWork = (pack: ServicePack) => {
    setWorkIntent({
      industry: pack.industry,
      service: pack.service,
      checkLabels: [...pack.checks],
    });
    navigate("/work");
  };

  return (
    <WorkspaceShell
      page={page}
      history={history}
      savedCount={actualSavedIds.length}
      pending={mutation.isPending}
      onOpen={openAnswer}
      onNew={fresh}
      density={density}
      toggleDensity={() =>
        setDensity(v => (v === "comfortable" ? "compact" : "comfortable"))
      }
      signedIn={auth.isAuthenticated}
      onSignIn={startLogin}
    >
      {mutation.isPending && (
        <div className="pending-banner" role="status" aria-live="polite">
          <Loader2 size={18} className="spin" />
          <div>
            <strong>Research is in progress.</strong>
            <span>
              Started {startedAt ? formatDate(startedAt) : "just now"} ·{" "}
              {elapsed}s elapsed. No estimated progress or automatic retry.
            </span>
          </div>
          {page !== "research" && (
            <Link href="/">
              Return to research <ArrowRight size={15} />
            </Link>
          )}
        </div>
      )}
      {readinessQuery.error && (
        <div className="notice error" role="alert">
          Readiness could not be checked, so research remains disabled. No
          healthy status is assumed.
          <button
            type="button"
            className="text-button"
            onClick={() => void readinessQuery.refetch()}
          >
            Retry readiness
          </button>
        </div>
      )}
      {page !== "research" && error && (
        <div className="notice error" role="alert">
          The latest request could not complete.{" "}
          <Link href="/">
            Return to your preserved draft <ArrowRight size={14} />
          </Link>
        </div>
      )}
      {compareOpen && comparison.length === 2 ? (
        <ComparisonView
          answers={comparison}
          onClose={() => setCompareOpen(false)}
        />
      ) : (
        <>
          {page === "research" && (
            <div className="research-home">
              <div className="home-heading">
                <div>
                  <span className="eyeline">
                    <span className="eyeline-dot" /> BPO INTELLIGENCE
                  </span>
                  <h1>
                    Research with a <br />
                    <span>clearer view.</span>
                  </h1>
                  <p>
                    Turn operational questions into evidence you can inspect.
                    <br className="desktop-break" /> Five service lines.
                    Better-informed work across the US and India.
                  </p>
                </div>
                <div className="market-badge">
                  <span>
                    <Globe2 size={20} />
                  </span>
                  <div>
                    <strong>Two markets. One workspace.</strong>
                    <small>US + India · Public research</small>
                  </div>
                </div>
              </div>
              <div className="workspace-ribbon">
                <span>
                  <Layers3 size={17} />
                  <strong>From research to a better process.</strong>
                </span>
                <Link href="/industries">
                  Explore service playbooks <ArrowUpRight size={15} />
                </Link>
                <Link href="/work">
                  <BriefcaseBusiness size={15} />
                  Planning queue <b>{planning?.items.length ?? 0}</b>
                  <ArrowRight size={15} />
                </Link>
              </div>
              <div className="home-grid">
                <div className="primary-canvas">
                  <ResearchComposer
                    draft={draft}
                    updateDraft={d => {
                      setDraft(d);
                      setError(null);
                    }}
                    submit={submit}
                    pending={mutation.isPending}
                    error={error}
                    access={access}
                    readiness={readiness}
                    authLoading={
                      auth.loading ||
                      accessQuery.isLoading ||
                      readinessQuery.isLoading
                    }
                    onSignIn={startLogin}
                  />
                  {current ? (
                    <AnswerView
                      key={current.id}
                      answer={current}
                      saved={actualSavedIds.includes(current.id)}
                      onSave={() => saveAnswer(current.id)}
                    />
                  ) : (
                    <EmptyEvidence />
                  )}
                </div>
                <aside className="context-rail" aria-label="Research context">
                  <section className="desk-guide">
                    <span className="eyeline">A BETTER WAY TO RESEARCH</span>
                    <h2>
                      From question
                      <br />
                      to confidence<span>.</span>
                    </h2>
                    <p>
                      Not just an answer.
                      <br />A source you can inspect.
                    </p>
                    <ol>
                      <li>
                        <span>01</span>
                        <div>
                          <strong>Ask a focused question</strong>
                          <p>A company, a policy, a workflow.</p>
                        </div>
                      </li>
                      <li>
                        <span>02</span>
                        <div>
                          <strong>Check the original</strong>
                          <p>
                            We match quotations against freshly retrieved text.
                          </p>
                        </div>
                      </li>
                      <li>
                        <span>03</span>
                        <div>
                          <strong>Make your own call</strong>
                          <p>Review the context and applicability.</p>
                        </div>
                      </li>
                    </ol>
                    <Link href="/sources">
                      Our source policy <ArrowUpRight size={15} />
                    </Link>
                  </section>
                  <section className="session-snapshot">
                    <div className="section-heading">
                      <h3>Your session</h3>
                      <Clock3 size={15} />
                    </div>
                    <div className="snapshot-values">
                      <div>
                        <strong>
                          {history.length.toString().padStart(2, "0")}
                        </strong>
                        <span>Returned answers</span>
                      </div>
                      <div>
                        <strong>
                          {actualSavedIds.length.toString().padStart(2, "0")}
                        </strong>
                        <span>Saved for review</span>
                      </div>
                    </div>
                    <Link href="/history">
                      Open session research <ArrowRight size={14} />
                    </Link>
                    <p>
                      Research answers stay in this browser session. Export
                      important evidence before refreshing.
                    </p>
                  </section>
                  <div className="source-boundary">
                    <ShieldCheck size={18} />
                    <p>
                      <strong>Real sources. Honest limits.</strong> Public HTML
                      and text only. A source match establishes provenance—not
                      truth or legal applicability.
                    </p>
                  </div>
                </aside>
              </div>
            </div>
          )}
          {page === "history" && (
            <Suspense fallback={<p role="status">Opening your session…</p>}>
              <SessionPage
                history={history}
                savedIds={actualSavedIds}
                compareIds={actualCompareIds}
                selected={selected}
                onOpen={openAnswer}
                onSave={saveAnswer}
                onCompare={selectCompare}
                onClear={clear}
                onUndo={restore}
                canUndo={Boolean(undo)}
                onCompareOpen={() => setCompareOpen(true)}
              />
            </Suspense>
          )}
          {page === "industries" && (
            <Suspense
              fallback={<p role="status">Opening service playbooks…</p>}
            >
              <IndustriesPage
                onResearch={prepareResearch}
                onPlan={prepareWork}
              />
            </Suspense>
          )}
          {page === "work" && (
            <Suspense
              fallback={<p role="status">Opening your planning queue…</p>}
            >
              <WorkPage
                key={auth.user?.id ?? "anonymous"}
                aggregate={planning}
                loading={planningQuery.isLoading || auth.loading}
                error={
                  planningQuery.error instanceof Error
                    ? planningQuery.error.message
                    : null
                }
                pending={planningCommand.isPending || planningInflight.current}
                signedIn={auth.isAuthenticated}
                onCommand={planningCommandForPage}
                onRetry={() => void planningQuery.refetch()}
                history={history}
                createIntent={workIntent}
                onIntentConsumed={() => setWorkIntent(null)}
              />
            </Suspense>
          )}
          {page === "sources" && (
            <Suspense fallback={<p role="status">Opening source policy…</p>}>
              <PolicyPage />
            </Suspense>
          )}
          {page === "setup" && (
            <Suspense fallback={<p role="status">Opening deferred setup…</p>}>
              <SetupPage />
            </Suspense>
          )}
        </>
      )}
      {actualCompareIds.length > 0 && !compareOpen && (
        <div className="compare-tray">
          <span>
            <Bookmark size={16} />
            {actualCompareIds.length}/2 answers selected
          </span>
          <button
            type="button"
            className="primary-button"
            disabled={comparison.length !== 2}
            onClick={() => setCompareOpen(true)}
          >
            Compare evidence <ArrowRight size={15} />
          </button>
          <button
            type="button"
            className="text-button"
            onClick={() => setCompareIds([])}
          >
            Clear
          </button>
        </div>
      )}
    </WorkspaceShell>
  );
}
