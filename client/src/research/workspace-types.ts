import type { ResearchCountry } from "@shared/research";
import type { IndustryId } from "@shared/industries";

export type WorkspacePage =
  | "research"
  | "sources"
  | "history"
  | "setup"
  | "industries"
  | "work";
export interface ResearchDraft {
  question: string;
  country: ResearchCountry;
  industry?: IndustryId;
  mode: "web" | "direct";
  sourceUrls: string[];
}
export const emptyDraft = (): ResearchDraft => ({
  question: "",
  country: "BOTH",
  industry: "healthcare",
  mode: "web",
  sourceUrls: [""],
});
