import type { ResearchCountry } from "@shared/research";

export type WorkspacePage = "research" | "sources" | "history" | "setup";
export interface ResearchDraft {
  question: string;
  country: ResearchCountry;
  mode: "web" | "direct";
  sourceUrls: string[];
}
export const emptyDraft = (): ResearchDraft => ({
  question: "",
  country: "BOTH",
  mode: "web",
  sourceUrls: [""],
});
