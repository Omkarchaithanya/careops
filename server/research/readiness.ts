import { probeResearchDatabase } from "../db";
import { listLLMModels } from "../_core/llm";
import { RESEARCH_MODEL } from "./prompt";
import { ResearchProviderError } from "./errors";

type Dependency = { status: "ready" | "unavailable"; message: string };
export type Readiness = {
  status: "ok" | "unavailable";
  mode: "live-public-research";
  operationsEnabled: false;
  checkedAt: string;
  database: Dependency;
  search: Dependency;
};
let cachedSearch: Dependency | undefined;
let until = 0;
let pending: Promise<Readiness> | undefined;
export function resetReadiness() {
  cachedSearch = undefined;
  until = 0;
  pending = undefined;
}
async function bounded<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("Dependency timeout")), 6000);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
async function databaseCheck(): Promise<Dependency> {
  try {
    await bounded(probeResearchDatabase());
    return {
      status: "ready",
      message: "Database reachable; research accounting table available.",
    };
  } catch {
    return {
      status: "unavailable",
      message:
        "Database or research accounting table unavailable. Apply the committed migrations and check managed MySQL.",
    };
  }
}
async function searchCheck(): Promise<Dependency> {
  try {
    if (cachedSearch && Date.now() < until) return cachedSearch;
    const catalog = await listLLMModels({ timeoutMs: 5000, maxRetries: 0 });
    const model = catalog.data.find(item => item.id === RESEARCH_MODEL) as
      | {
          capabilities?: {
            builtin_tools?: {
              web_search?: { enabled?: boolean; type?: string };
            };
          };
        }
      | undefined;
    if (
      model?.capabilities?.builtin_tools?.web_search?.enabled !== true ||
      model.capabilities.builtin_tools.web_search.type !== "web_search"
    )
      throw new Error("Capability absent");
    cachedSearch = {
      status: "ready",
      message:
        "Native web-search capability advertised. Credits and source availability are not benchmarked.",
    };
    until = Date.now() + 15_000;
    return cachedSearch;
  } catch {
    cachedSearch = {
      status: "unavailable",
      message:
        "Search catalog/capability unavailable. Paid web search is paused; signed-in direct-source inspection remains possible when the database is ready.",
    };
    until = Date.now() + 15_000;
    return cachedSearch;
  }
}
export async function getReadiness(): Promise<Readiness> {
  if (pending) return pending;
  pending = (async () => {
    const [database, search] = await Promise.all([
      databaseCheck(),
      searchCheck(),
    ]);
    const result: Readiness = {
      status:
        database.status === "ready" && search.status === "ready"
          ? "ok"
          : "unavailable",
      mode: "live-public-research",
      operationsEnabled: false,
      checkedAt: new Date().toISOString(),
      database,
      search,
    };
    return result;
  })().finally(() => {
    pending = undefined;
  });
  return pending;
}
export async function ensureSearchCapability() {
  const status = await getReadiness();
  if (status.search.status !== "ready") throw new ResearchProviderError();
}
