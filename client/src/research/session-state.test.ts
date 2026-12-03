import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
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
import type {
  ResearchAnswer,
  VerifiedEvidence,
} from "../../../shared/research";

vi.mock("wouter", () => ({
  Link: ({ children, href }: { children: ReactNode; href: string }) =>
    createElement("a", { href }, children),
}));

let SessionPage: typeof import("./SessionPage").default;
let root: Root;
let dom: JSDOM;

function evidence(id: string, domain: string): VerifiedEvidence {
  return {
    id,
    domain,
    url: `https://${domain}/policy`,
    title: `Test-only policy ${id}`,
    quote: `Test-only exact quotation ${id}.`,
    context: "Test-only surrounding context.",
    retrievedAt: "2026-12-03T03:00:00.000Z",
    sourceDate: null,
    contentHash: `test-only-hash-${id}`,
    verification: "exact-source-match",
  };
}

function answer(id: string, country: "US" | "IN"): ResearchAnswer {
  return {
    id,
    question: `Test-only question ${id}`,
    country,
    status: "verified-excerpts",
    mode: "live-search",
    searchedAt: "2026-12-03T03:00:00.000Z",
    completedAt: "2026-12-03T03:00:01.000Z",
    model: "test-only-model",
    promptVersion: "test-only-prompt",
    evidence: [
      evidence(`${id}-one`, `${id}.test`),
      evidence(`${id}-two`, "shared.test"),
    ],
    warnings: ["Test-only review warning."],
    rejectedSources: [
      {
        url: "https://unverified.test/candidate",
        reason: "Test-only rejected candidate.",
      },
    ],
    message: "Test fixtures are never loaded by the runtime.",
  };
}

const a = answer("a", "US");
const b = answer("b", "IN");

beforeAll(async () => {
  ({ default: SessionPage } = await import("./SessionPage"));
});

beforeEach(() => {
  dom = new JSDOM('<!doctype html><div id="root"></div>', {
    url: "http://localhost/history",
  });
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("window", dom.window);
  vi.stubGlobal("document", dom.window.document);
  vi.stubGlobal("navigator", dom.window.navigator);
  vi.stubGlobal("HTMLElement", dom.window.HTMLElement);
  vi.stubGlobal("Node", dom.window.Node);
  vi.stubGlobal("CustomEvent", dom.window.CustomEvent);
  root = createRoot(dom.window.document.getElementById("root")!);
});

afterEach(() => {
  act(() => root.unmount());
  dom.window.close();
  vi.unstubAllGlobals();
});

async function render(selected: ResearchAnswer, savedIds: string[] = []) {
  await act(async () => {
    root.render(
      createElement(SessionPage, {
        history: [a, b],
        selected,
        savedIds,
        compareIds: [],
        onOpen: vi.fn(),
        onSave: vi.fn(),
        onCompare: vi.fn(),
        onClear: vi.fn(),
        onUndo: vi.fn(),
        canUndo: false,
        onCompareOpen: vi.fn(),
      })
    );
  });
}

async function selectValue(label: string, value: string) {
  const select = document.querySelector<HTMLSelectElement>(
    `select[aria-label="${label}"]`
  )!;
  expect(select).not.toBeNull();
  await act(async () => {
    select.value = value;
    select.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
  });
}

async function clickButton(prefix: string) {
  const button = [...document.querySelectorAll("button")].find(node =>
    node.textContent?.trim().startsWith(prefix)
  );
  expect(button).toBeDefined();
  await act(async () => button!.click());
}

describe("session selection and evidence state", () => {
  it("resets source-domain and review-tab state when another answer is selected", async () => {
    await render(a);
    await selectValue("Filter evidence by source domain", "a.test");
    expect(document.querySelectorAll(".evidence-card")).toHaveLength(1);

    await render(b);
    expect(
      document.querySelector<HTMLSelectElement>(
        'select[aria-label="Filter evidence by source domain"]'
      )?.value
    ).toBe("ALL");
    expect(document.querySelectorAll(".evidence-card")).toHaveLength(2);

    await clickButton("Review notes");
    expect(document.querySelector(".review-panel")).not.toBeNull();
    expect(document.querySelector(".rejected-source code")?.textContent).toBe(
      "https://unverified.test/candidate"
    );
    expect(document.querySelector(".rejected-source a")).toBeNull();

    await render(a);
    expect(document.querySelector(".review-panel")).toBeNull();
    expect(document.querySelectorAll(".evidence-card")).toHaveLength(2);
  });

  it("labels an out-of-filter selection and can reset scope filters without hiding its evidence", async () => {
    await render(a);
    await selectValue("Requested scope", "IN");
    expect(document.querySelector(".session-list")?.textContent).not.toContain(
      a.question
    );
    expect(document.querySelector(".session-detail")?.textContent).toContain(
      "Selected result is outside the current filters"
    );
    expect(document.querySelector(".session-detail")?.textContent).toContain(
      a.question
    );
    await clickButton("Reset filters");
    expect(
      document.querySelector<HTMLSelectElement>(
        'select[aria-label="Requested scope"]'
      )?.value
    ).toBe("ALL");
    expect(
      document.querySelector(".session-detail")?.textContent
    ).not.toContain("Selected result is outside the current filters");
  });

  it("labels a selected answer that becomes hidden after unsaving with Saved active", async () => {
    await render(a, [a.id]);
    await clickButton("Saved");
    expect(
      document.querySelector(".session-detail")?.textContent
    ).not.toContain("Selected result is outside the current filters");
    await render(a, []);
    expect(document.querySelector(".session-list")?.textContent).toContain(
      "No history matches those filters"
    );
    expect(document.querySelector(".session-detail")?.textContent).toContain(
      "Selected result is outside the current filters"
    );
  });
});
