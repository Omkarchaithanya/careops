import { act, createElement, useRef, useState } from "react";
import type { Root } from "react-dom/client";
import { JSDOM } from "jsdom";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import type { ResearchAnswer } from "../../../shared/research";
import {
  attachWorkEvidence,
  createWorkItem,
  recordWorkReview,
  toggleWorkCheck,
  transitionWorkItem,
  updateWorkItem,
} from "./operations-core";
import type { WorkItem } from "../../../shared/planning";
import type { PlanningAction } from "../../../shared/planning-contract";
import { SERVICE_PACKS, type WorkCreateIntent } from "./service-packs";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

let createRoot: typeof import("react-dom/client").createRoot;
let WorkPage: typeof import("./WorkPage").default;
let root: Root;
let dom: JSDOM;
let observedItems: WorkItem[];
let nextId = 0;
let replaceIntent: (intent: WorkCreateIntent) => void;

function installDom() {
  dom = new JSDOM('<!doctype html><div id="root"></div>', {
    url: "http://localhost/",
  });
  vi.stubGlobal("window", dom.window);
  vi.stubGlobal("document", dom.window.document);
  vi.stubGlobal("navigator", dom.window.navigator);
  vi.stubGlobal("HTMLElement", dom.window.HTMLElement);
  vi.stubGlobal("Node", dom.window.Node);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("crypto", { randomUUID: () => `user-task-${++nextId}` });
}

beforeAll(async () => {
  // React DOM's input-event support must be detected after a DOM exists.
  installDom();
  ({ createRoot } = await import("react-dom/client"));
  ({ default: WorkPage } = await import("./WorkPage"));
  dom.window.close();
  vi.unstubAllGlobals();
});

beforeEach(() => {
  installDom();
  observedItems = [];
  root = createRoot(document.getElementById("root")!);
});
afterEach(() => {
  act(() => root.unmount());
  dom.window.close();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function Harness({
  intent = null,
  history = [],
  signedIn = true,
  loading = false,
  error = null,
}: {
  intent?: WorkCreateIntent | null;
  history?: ResearchAnswer[];
  signedIn?: boolean;
  loading?: boolean;
  error?: string | null;
}) {
  const [aggregate, setAggregate] = useState<{
    revision: number;
    items: WorkItem[];
  }>({
    revision: 0,
    items: [],
  });
  const aggregateRef = useRef(aggregate);
  const [createIntent, setIntent] = useState(intent);
  observedItems = aggregate.items;
  replaceIntent = setIntent;
  const onCommand = async (action: PlanningAction) => {
    const current = aggregateRef.current;
    let items = current.items;
    if (action.type === "create") {
      items = [
        ...items,
        createWorkItem(
          action.input,
          `user-task-${++nextId}`,
          "2026-12-03T03:00:00.000Z"
        ),
      ];
    } else if (action.type === "update") {
      const item = items.find(candidate => candidate.id === action.id)!;
      items = items.map(candidate =>
        candidate.id === action.id
          ? updateWorkItem(item, action.patch, "2026-12-03T03:01:00.000Z")
          : candidate
      );
    } else if (action.type === "transition") {
      const item = items.find(candidate => candidate.id === action.id)!;
      items = items.map(candidate =>
        candidate.id === action.id
          ? transitionWorkItem(item, action.status, "2026-12-03T03:02:00.000Z")
          : candidate
      );
    } else if (action.type === "check") {
      const item = items.find(candidate => candidate.id === action.id)!;
      items = items.map(candidate =>
        candidate.id === action.id
          ? toggleWorkCheck(item, action.checkId, "2026-12-03T03:03:00.000Z")
          : candidate
      );
    } else if (action.type === "review") {
      const item = items.find(candidate => candidate.id === action.id)!;
      items = items.map(candidate =>
        candidate.id === action.id
          ? recordWorkReview(item, action.note, "2026-12-03T03:04:00.000Z")
          : candidate
      );
    } else if (action.type === "attach") {
      const item = items.find(candidate => candidate.id === action.id)!;
      const answer = history.find(
        candidate => candidate.id === action.answerId
      )!;
      items = items.map(candidate =>
        candidate.id === action.id
          ? attachWorkEvidence(item, answer, "2026-12-03T03:05:00.000Z")
          : candidate
      );
    }
    const next = { revision: current.revision + 1, items };
    aggregateRef.current = next;
    setAggregate(next);
    return next;
  };
  return createElement(WorkPage, {
    aggregate,
    loading,
    error,
    pending: false,
    signedIn,
    onCommand,
    onRetry: vi.fn(),
    history,
    packs: SERVICE_PACKS,
    createIntent,
    onIntentConsumed: () => setIntent(null),
  });
}
async function mount(props: Parameters<typeof Harness>[0] = {}) {
  await act(async () => root.render(createElement(Harness, props)));
}
function button(text: string) {
  const result = [
    ...document.querySelectorAll<HTMLButtonElement>("button"),
  ].find(node => node.textContent?.trim() === text);
  if (!result) throw new Error(`Button not found: ${text}`);
  return result;
}
async function click(text: string) {
  await act(async () => button(text).click());
}
async function fill(selector: string, value: string) {
  const input = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(
    selector
  );
  if (!input) throw new Error(`Input not found: ${selector}`);
  const prototype =
    input.tagName === "TEXTAREA"
      ? dom.window.HTMLTextAreaElement.prototype
      : dom.window.HTMLInputElement.prototype;
  const setValue = Object.getOwnPropertyDescriptor(prototype, "value")!.set!;
  await act(async () => {
    setValue.call(input, value);
    input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
  });
}
async function submit(selector: string) {
  const form = document.querySelector(selector);
  if (!form) throw new Error(`Form not found: ${selector}`);
  await act(async () =>
    form.dispatchEvent(
      new dom.window.Event("submit", { bubbles: true, cancelable: true })
    )
  );
}
async function createTask() {
  await click("New planning task");
  await fill(
    ".work-create-card input",
    "Review public intake process guidance"
  );
  await submit(".work-create-card form");
  expect(observedItems).toHaveLength(1);
}

const verified: ResearchAnswer = {
  id: "fixture-verified-answer",
  question: "What does the public process page state?",
  country: "BOTH",
  industry: "healthcare",
  status: "verified-excerpts",
  mode: "direct-source",
  searchedAt: "2026-12-03T03:00:00.000Z",
  completedAt: "2026-12-03T03:00:01.000Z",
  model: null,
  promptVersion: "fixture-only",
  message: "Test-only verified record",
  rejectedSources: [],
  warnings: ["Test-only warning retained"],
  evidence: [
    {
      id: "fixture-source",
      title: "Test-only public source",
      url: "https://example.test/process",
      domain: "example.test",
      quote: "This is a test-only public process excerpt.",
      context: "Test-only context.",
      retrievedAt: "2026-12-03T03:00:00.000Z",
      contentHash: "fixture-hash",
      sourceDate: null,
      verification: "direct-source-extract",
    },
  ],
};

describe("planning queue component", () => {
  it.each([
    ["logout", { signedIn: false }],
    ["loading", { loading: true }],
    ["read failure", { error: "Durable planning storage is unavailable." }],
  ] as const)(
    "hides cached private tasks and disables export during %s",
    async (_state, props) => {
      await mount();
      await createTask();
      expect(button("Export JSON").disabled).toBe(false);
      await mount(props);
      expect(document.querySelectorAll(".work-row")).toHaveLength(0);
      expect(document.querySelector(".detail-form")).toBeNull();
      expect(document.body.textContent).not.toContain(
        "Review public intake process guidance"
      );
      expect(button("Export JSON").disabled).toBe(true);
      expect(button("New planning task").disabled).toBe(true);
    }
  );

  it("starts empty, with actual zero counts and a durable-queue warning", async () => {
    await mount();
    expect(observedItems).toEqual([]);
    expect(document.querySelectorAll(".work-row")).toHaveLength(0);
    expect(
      [...document.querySelectorAll(".work-count strong")].map(
        node => node.textContent
      )
    ).toEqual(["0", "0", "0", "0", "0"]);
    expect(document.body.textContent).toContain(
      "stored for your authenticated owner scope"
    );
    expect(button("Export JSON").disabled).toBe(true);
  });

  it("a playbook intent opens and prefills only a form, without creating any task", async () => {
    const pack = SERVICE_PACKS.find(pack => pack.industry === "commerce")!;
    await mount({
      intent: {
        industry: pack.industry,
        service: pack.service,
        checkLabels: pack.checks,
      },
    });
    expect(document.querySelector(".work-create-card")).not.toBeNull();
    expect(
      document.querySelector<HTMLInputElement>(".work-create-card input")?.value
    ).toBe("");
    expect(
      document.querySelector<HTMLSelectElement>(".work-create-card select")
        ?.value
    ).toBe("commerce");
    expect(observedItems).toEqual([]);
    expect(document.querySelectorAll(".work-row")).toHaveLength(0);
  });

  it("opens a blank task when a different playbook intent replaces a populated form", async () => {
    await mount();
    await click("New planning task");
    await fill(".work-create-card input", "Earlier healthcare planning draft");
    const pack = SERVICE_PACKS.find(pack => pack.industry === "finance")!;
    await act(async () =>
      replaceIntent({
        industry: pack.industry,
        service: pack.service,
        checkLabels: pack.checks,
      })
    );
    expect(
      document.querySelector<HTMLInputElement>(".work-create-card input")?.value
    ).toBe("");
    expect(
      document.querySelector<HTMLSelectElement>(".work-create-card select")
        ?.value
    ).toBe("finance");
    expect(observedItems).toEqual([]);
  });

  it("creates exactly the user's explicit task with no invented owner or deadline", async () => {
    await mount();
    await createTask();
    expect(observedItems[0]).toMatchObject({
      title: "Review public intake process guidance",
      status: "queued",
      ownerLabel: "",
      dueAt: null,
      market: "BOTH",
    });
    expect(observedItems[0].linkedAnswers).toEqual([]);
    expect(document.querySelectorAll(".work-row")).toHaveLength(1);
    expect(document.querySelector(".work-count strong")?.textContent).toBe("1");
  });

  it("requires checks and a self-review before completion, then clears them on reopening", async () => {
    await mount();
    await createTask();
    await click("Start work");
    await click("Send to review");
    expect(button("Complete task").disabled).toBe(true);
    for (const check of document.querySelectorAll<HTMLInputElement>(
      ".check-list input"
    )) {
      await act(async () => check.click());
    }
    expect(button("Complete task").disabled).toBe(true);
    await fill(
      ".review-form textarea",
      "Reviewed public context and all handoff quality checks."
    );
    await submit(".review-form");
    expect(button("Complete task").disabled).toBe(false);
    await click("Complete task");
    expect(observedItems[0].status).toBe("done");
    expect(
      document.querySelector<HTMLInputElement>(".detail-form input")?.disabled
    ).toBe(true);
    await click("Reopen task");
    expect(observedItems[0].status).toBe("in-progress");
    expect(observedItems[0].reviewNote).toBe("");
    expect(observedItems[0].checks.every(check => !check.done)).toBe(true);
  });

  it("does not offer empty-evidence answers and retains a complete attached snapshot", async () => {
    await mount({
      history: [{ ...verified, id: "empty-evidence", evidence: [] }, verified],
    });
    await createTask();
    expect(document.querySelectorAll(".answer-option")).toHaveLength(1);
    await act(async () =>
      document.querySelector<HTMLButtonElement>(".answer-option")!.click()
    );
    expect(observedItems[0].linkedAnswers).toEqual([verified]);
    expect(observedItems[0].linkedAnswers[0]).not.toBe(verified);
    expect(document.body.textContent).toContain(verified.evidence[0].quote);
    expect(observedItems[0].linkedAnswers[0].warnings).toEqual([
      "Test-only warning retained",
    ]);
    expect(document.querySelectorAll(".answer-option")).toHaveLength(0);
  });
});
