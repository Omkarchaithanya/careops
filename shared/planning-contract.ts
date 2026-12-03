import type { WorkItem, WorkItemInput, WorkStatus } from "./planning";

export type PlanningAction =
  | { type: "create"; input: WorkItemInput }
  | {
      type: "update";
      id: string;
      patch: Partial<Pick<WorkItem, "title" | "ownerLabel" | "priority" | "dueAt" | "notes">>;
    }
  | { type: "transition"; id: string; status: WorkStatus }
  | { type: "check"; id: string; checkId: string }
  | { type: "review"; id: string; note: string }
  | { type: "attach"; id: string; answerId: string }
  | { type: "import"; json: string };
