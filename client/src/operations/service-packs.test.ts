import { describe, expect, it } from "vitest";
import { INDUSTRY_IDS } from "../../../shared/industries";
import { SERVICE_PACKS } from "./service-packs";
import { createWorkItem } from "./operations-core";

// These tests validate configured templates, not the continuing truth of external pages.
describe("authored service planning packs", () => {
  it("covers exactly the supported industries without duplicate or hidden packs", () => {
    expect(SERVICE_PACKS).toHaveLength(INDUSTRY_IDS.length);
    expect(new Set(SERVICE_PACKS.map(pack => pack.industry))).toEqual(
      new Set(INDUSTRY_IDS)
    );
  });

  it.each(SERVICE_PACKS)(
    "keeps $industry recommendations, source references and public research separate",
    pack => {
      expect(pack.service.length).toBeGreaterThan(0);
      expect(pack.stages).toHaveLength(4);
      expect(pack.checks.length).toBeGreaterThan(0);
      expect(pack.checks.length).toBeLessThanOrEqual(8);
      expect(new Set(pack.checks).size).toBe(pack.checks.length);
      expect(pack.researchQuestion.length).toBeGreaterThanOrEqual(10);
      expect(pack.researchQuestion.length).toBeLessThanOrEqual(600);
      expect(pack.boundary).toMatch(/No /);
      expect(pack.references.length).toBeGreaterThanOrEqual(2);
      for (const reference of pack.references) {
        const url = new URL(reference.url);
        expect(url.protocol).toBe("https:");
        expect(url.username).toBe("");
        expect(reference.checkedAt).toBe("3 Dec 2026");
        expect(reference.title.length).toBeGreaterThan(0);
      }
      expect(pack).not.toHaveProperty("items");
      expect(pack).not.toHaveProperty("clients");
      const task = createWorkItem(
        {
          title: `Review ${pack.service}`,
          industry: pack.industry,
          service: pack.service,
          market: "BOTH",
          priority: "normal",
          ownerLabel: "",
          dueAt: null,
          notes: "",
          checkLabels: pack.checks,
        },
        `test-${pack.industry}`,
        "2026-12-03T03:00:00.000Z"
      );
      expect(task.checks.map(check => check.label)).toEqual(pack.checks);
    }
  );
});
