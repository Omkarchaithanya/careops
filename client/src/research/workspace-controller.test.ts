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
import type { ResearchAnswer, ResearchInput } from "@shared/research";
import {
  emptyDraft,
  type ResearchDraft,
  type WorkspacePage,
} from "./workspace-types";

interface Deferred {
  resolve: (answer: ResearchAnswer) => void;
  reject: (error: unknown) => void;
}

const harness = {
  calls: [] as ResearchInput[],
  deferreds: [] as Deferred[],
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

vi.mock("@/lib/trpc", () => ({
  trpc: { research: { answer: { useMutation: useHarnessMutation } } },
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
vi.mock("./InformationPages", () => ({
  PolicyPage: () => null,
  SetupPage: () => null,
}));
vi.mock("wouter", () => ({
  useLocation: () => ["/", vi.fn()],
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
  harness.calls.length = 0;
  harness.deferreds.length = 0;
  harness.composer = null;
  harness.shell = null;
  harness.answer = null;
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

  it("keeps research state in memory instead of persisting the draft or answer", async () => {
    await renderPage("research");
    await updateDraft(validDraft());
    await act(async () => {
      void harness.composer!.submit();
      harness.deferreds[0].resolve(answer);
      await Promise.resolve();
    });

    expect(localStorage.getItem("careops-research")).toBeNull();
    expect(localStorage.getItem("research-draft")).toBeNull();
    expect(localStorage.getItem("research-history")).toBeNull();
    expect(localStorage.getItem("careops-density")).toBe("comfortable");
  });
});
