import { act, createElement, useCallback, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { JSDOM } from "jsdom";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import type { ResearchAnswer, ResearchInput } from "../../../shared/research";
import { createWorkItem, type WorkItem } from "../../../shared/planning";
import {
  SERVICE_PACKS,
  type ServicePack,
  type WorkCreateIntent,
} from "../operations/service-packs";
import {
  emptyDraft,
  type ResearchDraft,
  type WorkspacePage,
} from "./workspace-types";

interface Deferred {
  resolve: (answer: ResearchAnswer) => void;
  reject: (error: unknown) => void;
}

interface AccessSnapshot {
  signedIn: boolean;
  canSpend: boolean;
  csrfToken: string;
}

interface AccessResult {
  data: AccessSnapshot;
  error?: Error;
}

interface AccessDeferred {
  resolve: (result: AccessResult) => void;
  reject: (error: unknown) => void;
}

const harness = {
  principalId: 1 as number | null,
  planningLoading: false,
  planningError: null as Error | null,
  planningScopes: [] as Array<{ scope: number } | undefined>,
  planningByPrincipal: new Map<
    number,
    { revision: number; items: WorkItem[] }
  >(),
  calls: [] as ResearchInput[],
  deferreds: [] as Deferred[],
  accessRefetchDeferred: false,
  accessRefetches: [] as AccessDeferred[],
  accessRefetchResults: [] as Array<AccessResult | Error>,
  planningCalls: [] as unknown[],
  composer: null as null | {
    draft: ResearchDraft;
    updateDraft: (draft: ResearchDraft) => void;
    submit: () => Promise<void>;
    pending: boolean;
    error: string | null;
  },
  shell: null as null | {
    page: WorkspacePage;
    history: ResearchAnswer[];
    pending: boolean;
    onNew: () => void;
  },
  answer: null as ResearchAnswer | null,
  navigate: vi.fn(),
  playbooks: null as null | {
    onResearch: (pack: ServicePack) => void;
    onPlan: (pack: ServicePack) => void;
  },
  work: null as null | {
    aggregate: { revision: number; items: WorkItem[] } | null;
    onCommand: (action: unknown) => Promise<unknown>;
    createIntent: WorkCreateIntent | null;
    onIntentConsumed: () => void;
  },
};

function useHarnessMutation() {
  const [isPending, setIsPending] = useState(false);
  const mutateAsync = useCallback((input: ResearchInput) => {
    harness.calls.push(input);
    setIsPending(true);
    return new Promise<ResearchAnswer>((resolve, reject) => {
      harness.deferreds.push({ resolve, reject });
    }).finally(() => setIsPending(false));
  }, []);
  return { isPending, mutateAsync };
}

vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({
    user: harness.principalId === null ? null : { id: harness.principalId },
    loading: false,
    error: null,
    isAuthenticated: harness.principalId !== null,
    refresh: vi.fn(),
    logout: vi.fn(),
  }),
}));
vi.mock("@/lib/trpc", () => ({
  trpc: {
    research: { answer: { useMutation: useHarnessMutation } },
    auth: {
      access: {
        useQuery: () => ({
          data: { signedIn: true, canSpend: true, csrfToken: "test-csrf" },
          isLoading: false,
          refetch: () => {
            if (harness.accessRefetchDeferred) {
              return new Promise<AccessResult>((resolve, reject) => {
                harness.accessRefetches.push({ resolve, reject });
              });
            }
            const next = harness.accessRefetchResults.shift();
            if (next instanceof Error) return Promise.reject(next);
            return Promise.resolve(
              next ?? {
                data: {
                  signedIn: true,
                  canSpend: true,
                  csrfToken: "test-csrf",
                },
              }
            );
          },
        }),
      },
    },
    readiness: {
      useQuery: () => ({
        data: {
          status: "ok",
          database: { status: "ready", message: "" },
          search: { status: "ready", message: "" },
          checkedAt: "2026-12-03T03:00:00.000Z",
          operationsEnabled: false,
        },
        isLoading: false,
      }),
    },
    planning: {
      get: {
        useQuery: (scope: { scope: number } | undefined) => {
          harness.planningScopes.push(scope);
          return {
            data: scope
              ? (harness.planningByPrincipal.get(scope.scope) ?? {
                  revision: 0,
                  items: [],
                })
              : undefined,
            isLoading: harness.planningLoading,
            error: harness.planningError,
          };
        },
      },
      command: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: async (input: unknown) => {
            harness.planningCalls.push(input);
            return { revision: 1, items: [] };
          },
        }),
      },
    },
    useUtils: () => ({
      auth: { access: { invalidate: vi.fn() } },
      planning: { get: { setData: vi.fn(), invalidate: vi.fn() } },
    }),
  },
}));
vi.mock("./WorkspaceShell", () => ({
  default: (props: typeof harness.shell & { children?: unknown }) => {
    harness.shell = props as NonNullable<typeof harness.shell>;
    return props.children;
  },
}));
vi.mock("./ResearchComposer", () => ({
  validateDraft: (draft: ResearchDraft) =>
    draft.question.trim().length < 10 ? "Question is too short" : null,
  default: (props: NonNullable<typeof harness.composer>) => {
    harness.composer = props;
    return null;
  },
}));
vi.mock("./EvidenceView", () => ({
  AnswerView: ({ answer }: { answer: ResearchAnswer }) => {
    harness.answer = answer;
    return null;
  },
  EmptyEvidence: () => {
    harness.answer = null;
    return null;
  },
  ComparisonView: () => null,
}));
vi.mock("./SessionPage", () => ({ default: () => null }));
vi.mock("../operations/OperationsRoutes", () => ({
  ServicePlaybooksPage: (props: NonNullable<typeof harness.playbooks>) => {
    harness.playbooks = props;
    return null;
  },
  WorkQueuePage: (props: NonNullable<typeof harness.work>) => {
    harness.work = props;
    return null;
  },
}));
vi.mock("./InformationPages", () => ({
  PolicyPage: () => null,
  SetupPage: () => null,
}));
vi.mock("wouter", () => ({
  useLocation: () => ["/", harness.navigate],
  Link: ({ children }: { children: unknown }) => children,
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

let ResearchWorkspace: (props: {
  page: WorkspacePage;
}) => ReturnType<typeof createElement>;
let root: Root;
let dom: JSDOM;

const answer: ResearchAnswer = {
  id: "answer-1",
  question: "What are public prior authorization requirements?",
  country: "US",
  status: "verified-excerpts",
  mode: "live-search",
  searchedAt: "2026-12-03T03:00:00.000Z",
  completedAt: "2026-12-03T03:00:01.000Z",
  model: "test-model",
  promptVersion: "test-prompt",
  evidence: [],
  rejectedSources: [],
  warnings: [],
  message: "Verified excerpts only.",
};

beforeAll(async () => {
  ({ default: ResearchWorkspace } = await import("./Research"));
});

beforeEach(() => {
  dom = new JSDOM('<!doctype html><div id="root"></div>', {
    url: "http://localhost/",
  });
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("window", dom.window);
  vi.stubGlobal("document", dom.window.document);
  vi.stubGlobal("navigator", dom.window.navigator);
  vi.stubGlobal("localStorage", dom.window.localStorage);
  harness.principalId = 1;
  harness.planningLoading = false;
  harness.planningError = null;
  harness.planningScopes.length = 0;
  harness.planningByPrincipal.clear();
  harness.calls.length = 0;
  harness.deferreds.length = 0;
  harness.accessRefetchDeferred = false;
  harness.accessRefetches.length = 0;
  harness.accessRefetchResults.length = 0;
  harness.planningCalls.length = 0;
  harness.composer = null;
  harness.shell = null;
  harness.answer = null;
  harness.playbooks = null;
  harness.work = null;
  harness.navigate.mockClear();
  root = createRoot(dom.window.document.getElementById("root")!);
});

afterEach(() => {
  act(() => root.unmount());
  dom.window.close();
  vi.unstubAllGlobals();
});

afterAll(() => vi.restoreAllMocks());

async function renderPage(page: WorkspacePage) {
  await act(async () => {
    root.render(createElement(ResearchWorkspace, { page }));
  });
}

async function updateDraft(draft: ResearchDraft) {
  await act(async () => {
    harness.composer!.updateDraft(draft);
  });
}

function validDraft(overrides: Partial<ResearchDraft> = {}): ResearchDraft {
  return {
    ...emptyDraft(),
    question: "What are public prior authorization requirements?",
    ...overrides,
  };
}

describe("ResearchWorkspace controller", () => {
  it("partitions planning reads by principal and immediately hides rows after logout", async () => {
    const item = createWorkItem(
      {
        title: "Review public owner-one workflow",
        industry: "healthcare",
        market: "US",
        service: "Public planning",
        ownerLabel: "",
        priority: "normal",
        dueAt: null,
        notes: "",
        checkLabels: ["Check scope"],
      },
      "owner-one-only",
      "2026-12-03T03:00:00.000Z"
    );
    harness.planningByPrincipal.set(1, { revision: 1, items: [item] });
    await renderPage("work");
    expect(harness.work?.aggregate?.items).toEqual([item]);
    expect(harness.planningScopes.at(-1)).toEqual({ scope: 1 });
    harness.principalId = 2;
    harness.planningLoading = true;
    await renderPage("work");
    expect(harness.planningScopes.at(-1)).toEqual({ scope: 2 });
    expect(harness.work?.aggregate).toBeNull();
    // An old response only populates its original principal's cache partition.
    harness.planningByPrincipal.set(1, { revision: 2, items: [item] });
    harness.planningLoading = false;
    await renderPage("work");
    expect(harness.work?.aggregate?.items).toEqual([]);
    harness.planningError = new Error("Storage read failed");
    await renderPage("work");
    expect(harness.work?.aggregate).toBeNull();
    harness.principalId = null;
    await renderPage("work");
    expect(harness.work?.aggregate).toBeNull();
  });

  it("preserves the controlled draft across research, sources, and research pages", async () => {
    await renderPage("research");
    const draft = validDraft({
      country: "IN",
      mode: "direct",
      sourceUrls: ["https://example.test/policy"],
    });
    await updateDraft(draft);

    await renderPage("sources");
    await renderPage("research");

    expect(harness.composer?.draft).toEqual(draft);
    expect(harness.composer?.draft.question).toBe(draft.question);
    expect(harness.composer?.draft.sourceUrls).toEqual(draft.sourceUrls);
  });

  it("rejects an errored access result even when the query retains old signed-in data", async () => {
    await renderPage("research");
    await updateDraft(validDraft());
    harness.accessRefetchResults.push({
      data: { signedIn: true, canSpend: true, csrfToken: "stale-token" },
      error: new Error("Access query failed"),
    });
    await act(async () => {
      await harness.composer!.submit();
    });
    expect(harness.calls).toHaveLength(0);
    expect(harness.composer?.error).toMatch(/Access could not be refreshed/);
    expect(harness.composer?.draft.question).toBe(validDraft().question);
  });

  it("deduplicates submits, keeps pending while navigating, and stores the actual answer", async () => {
    await renderPage("research");
    await updateDraft(validDraft({ country: "US" }));
    const submit = harness.composer!.submit;
    await act(async () => {
      void submit();
      void submit();
      await Promise.resolve();
    });

    expect(harness.calls).toHaveLength(1);
    expect(harness.calls[0]).toEqual({
      question: answer.question,
      country: "US",
      industry: "healthcare",
      sourceUrls: [],
    });

    await renderPage("sources");
    expect(harness.shell?.pending).toBe(true);
    expect(dom.window.document.body.textContent).toContain(
      "No estimated progress or automatic retry."
    );

    await act(async () => {
      harness.deferreds[0].resolve(answer);
      await Promise.resolve();
    });
    expect(harness.calls).toHaveLength(1);
    expect(harness.shell?.history).toEqual([answer]);
    expect(harness.shell?.pending).toBe(false);

    await renderPage("research");
    expect(harness.answer).toEqual(answer);
  });

  it("guards duplicate submits while access refresh is deferred and snapshots the submitted intent", async () => {
    await renderPage("research");
    await updateDraft(validDraft({ country: "US" }));
    harness.accessRefetchDeferred = true;
    const submit = harness.composer!.submit;

    await act(async () => {
      void submit();
      void submit();
      await Promise.resolve();
    });
    expect(harness.accessRefetches).toHaveLength(1);
    expect(harness.calls).toHaveLength(0);

    await updateDraft(validDraft({ country: "IN" }));
    harness.accessRefetches[0].resolve({
      data: { signedIn: true, canSpend: true, csrfToken: "fresh-csrf" },
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(harness.calls).toHaveLength(1);
    expect(harness.calls[0]).toMatchObject({
      question: answer.question,
      country: "US",
    });
  });

  it("releases the submit guard after access is denied", async () => {
    await renderPage("research");
    await updateDraft(validDraft());
    harness.accessRefetchResults.push({
      data: { signedIn: false, canSpend: false, csrfToken: "" },
    });

    await act(async () => {
      void harness.composer!.submit();
      await Promise.resolve();
    });
    expect(harness.calls).toHaveLength(0);
    expect(harness.composer?.error).toContain("Sign in with Manus");

    await act(async () => {
      void harness.composer!.submit();
      await Promise.resolve();
    });
    expect(harness.calls).toHaveLength(1);
  });

  it("releases the submit guard after access refresh fails", async () => {
    await renderPage("research");
    await updateDraft(validDraft());
    harness.accessRefetchResults.push(new Error("access unavailable"));

    await act(async () => {
      void harness.composer!.submit();
      await Promise.resolve();
    });
    expect(harness.calls).toHaveLength(0);
    expect(harness.composer?.error).toBe("access unavailable");

    await act(async () => {
      void harness.composer!.submit();
      await Promise.resolve();
    });
    expect(harness.calls).toHaveLength(1);
  });

  it("preserves the draft on failure and never retries automatically", async () => {
    await renderPage("research");
    const draft = validDraft({
      country: "BOTH",
      mode: "direct",
      sourceUrls: ["https://example.test/source"],
    });
    await updateDraft(draft);
    await act(async () => {
      void harness.composer!.submit();
      await Promise.resolve();
    });

    await act(async () => {
      harness.deferreds[0].reject(new Error("provider unavailable"));
      await Promise.resolve();
    });
    await renderPage("sources");
    await renderPage("research");

    expect(harness.calls).toHaveLength(1);
    expect(harness.composer?.draft).toEqual(draft);
    expect(harness.composer?.error).toBe("provider unavailable");
  });

  it("blocks new research while pending, then clears only the active draft and answer when idle", async () => {
    await renderPage("research");
    await updateDraft(validDraft());
    await act(async () => {
      void harness.composer!.submit();
      await Promise.resolve();
    });
    const draftBeforePendingNew = harness.composer!.draft;
    await act(async () => {
      harness.shell!.onNew();
      await Promise.resolve();
    });
    expect(harness.composer?.draft).toEqual(draftBeforePendingNew);

    await act(async () => {
      harness.deferreds[0].resolve(answer);
      await Promise.resolve();
    });
    await act(async () => {
      harness.shell!.onNew();
      await Promise.resolve();
    });
    await renderPage("research");

    expect(harness.composer?.draft).toEqual(emptyDraft());
    expect(harness.answer).toBeNull();
    expect(harness.calls).toHaveLength(1);
  });

  it("forwards the chosen industry and preserves its draft through the new routes", async () => {
    await renderPage("research");
    const draft = validDraft({ industry: "commerce", country: "IN" });
    await updateDraft(draft);
    await renderPage("industries");
    await renderPage("work");
    await renderPage("research");
    expect(harness.composer?.draft).toEqual(draft);
    await act(async () => {
      void harness.composer!.submit();
      await Promise.resolve();
      harness.deferreds[0].resolve({
        ...answer,
        industry: "commerce",
        country: "IN",
      });
      await Promise.resolve();
    });
    expect(harness.calls[0]).toMatchObject({
      industry: "commerce",
      country: "IN",
    });
    expect(harness.calls).toHaveLength(1);
  });

  it("playbook actions only fill a research draft or open a task intent", async () => {
    const pack = SERVICE_PACKS.find(pack => pack.industry === "logistics")!;
    await renderPage("research");
    await updateDraft(validDraft({ country: "IN" }));
    await renderPage("industries");
    await act(async () => harness.playbooks!.onResearch(pack));
    expect(harness.calls).toHaveLength(0);
    expect(harness.navigate).toHaveBeenLastCalledWith("/");
    await renderPage("research");
    expect(harness.composer?.draft).toMatchObject({
      industry: "logistics",
      question: pack.researchQuestion,
      country: "IN",
      mode: "web",
    });
    await renderPage("industries");
    await act(async () => harness.playbooks!.onPlan(pack));
    expect(harness.navigate).toHaveBeenLastCalledWith("/work");
    await renderPage("work");
    expect(harness.work?.aggregate?.items).toEqual([]);
    expect(harness.work?.createIntent).toEqual({
      industry: pack.industry,
      service: pack.service,
      checkLabels: pack.checks,
    });
    expect(harness.calls).toHaveLength(0);
    await act(async () => harness.work!.onIntentConsumed());
    expect(harness.work?.createIntent).toBeNull();
  });

  it("keeps explicitly created planning records across route changes without local storage", async () => {
    const pack = SERVICE_PACKS[0];
    const item = createWorkItem(
      {
        title: "Review public intake workflow",
        industry: pack.industry,
        market: "BOTH",
        service: pack.service,
        ownerLabel: "",
        priority: "normal",
        dueAt: null,
        notes: "",
        checkLabels: pack.checks,
      },
      "controller-test-task",
      "2026-12-03T03:00:00.000Z"
    );
    await renderPage("work");
    await act(async () =>
      harness.work!.onCommand({
        type: "create",
        input: {
          title: item.title,
          industry: item.industry,
          market: item.market,
          service: item.service,
          ownerLabel: item.ownerLabel,
          priority: item.priority,
          dueAt: item.dueAt,
          notes: item.notes,
          checkLabels: item.checks.map(check => check.label),
        },
      })
    );
    await renderPage("sources");
    await renderPage("research");
    await renderPage("industries");
    await renderPage("work");
    expect(harness.planningCalls).toHaveLength(1);
    expect(harness.planningCalls[0]).toMatchObject({
      revision: 0,
      action: { type: "create", input: { title: item.title } },
    });
    expect(localStorage.getItem("careops-work")).toBeNull();
    expect(localStorage.getItem("careops-planning")).toBeNull();
    expect(harness.calls).toHaveLength(0);
  });

  it("keeps research state in memory instead of persisting the draft or answer", async () => {
    await renderPage("research");
    await updateDraft(validDraft());
    await act(async () => {
      void harness.composer!.submit();
      await Promise.resolve();
      harness.deferreds[0].resolve(answer);
      await Promise.resolve();
    });

    expect(localStorage.getItem("careops-research")).toBeNull();
    expect(localStorage.getItem("research-draft")).toBeNull();
    expect(localStorage.getItem("research-history")).toBeNull();
    expect(localStorage.getItem("careops-density")).toBe("comfortable");
  });
});
