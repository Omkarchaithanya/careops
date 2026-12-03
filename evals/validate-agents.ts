import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const agentFiles = [
  {
    file: "agents/us-denial-assistant.md",
    name: "us-denial-assistant",
    color: "blue",
  },
  {
    file: "agents/india-dossier-assistant.md",
    name: "india-dossier-assistant",
    color: "cyan",
  },
  {
    file: "agents/quality-review-assistant.md",
    name: "quality-review-assistant",
    color: "yellow",
  },
];
const allowedTools = '["Read", "Grep", "Glob"]';
const taskTypes = [
  "us_denial_triage",
  "india_dossier",
  "qa_audit",
  "intake_extraction",
  "eligibility_summary",
  "business_analytics",
];
const workStates = [
  "new",
  "triaged",
  "assigned",
  "in-progress",
  "blocked",
  "pending-review",
  "approved",
  "awaiting-external-response",
  "resolved",
  "reopened",
  "cancelled",
];
const proposalKeys = [
  "case_id",
  "tenant_id",
  "task_type",
  "source_refs",
  "extracted_fields",
  "proposed_action",
  "discrepancies",
  "uncertainty_flags",
  "review_required",
  "policy_version",
  "prompt_version",
  "model_version",
  "next_state",
  "escalation",
  "audit_event",
];

function fail(message: string): never {
  throw new Error(message);
}

function frontmatter(text: string): string {
  const match = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!match) fail("missing YAML frontmatter");
  return match[1];
}

function scalar(meta: string, key: string): string {
  const match = meta.match(new RegExp(`^${key}:\\s*(.+)$`, "m"));
  if (!match) fail(`missing ${key}`);
  return match[1].trim().replace(/^['"]|['"]$/g, "");
}

for (const expected of agentFiles) {
  const text = readFileSync(join(root, expected.file), "utf8");
  const meta = frontmatter(text);
  const name = scalar(meta, "name");
  if (
    !/^[a-z0-9](?:[a-z0-9-]{1,48}[a-z0-9])?$/.test(name) ||
    name !== expected.name
  )
    fail(`${expected.file}: invalid name`);
  const description = scalar(meta, "description");
  if (
    !/^Use this agent when /i.test(description) ||
    !description.includes("Typical triggers include") ||
    !description.includes("When to invoke")
  )
    fail(`${expected.file}: description lacks trigger contract`);
  if (scalar(meta, "model") !== "inherit")
    fail(`${expected.file}: model must be inherit`);
  if (scalar(meta, "color") !== expected.color)
    fail(`${expected.file}: unexpected color`);
  if (scalar(meta, "tools") !== allowedTools)
    fail(`${expected.file}: tools must be exactly ${allowedTools}`);
  const triggerStart = text.indexOf("## When to invoke");
  const nextSection =
    triggerStart < 0 ? -1 : text.indexOf("\n## ", triggerStart + 1);
  const triggerSection =
    triggerStart < 0
      ? ""
      : text.slice(triggerStart, nextSection < 0 ? text.length : nextSection);
  const bullets = triggerSection
    .split("\n")
    .filter(line => /^- \*\*/.test(line));
  if (bullets.length < 2 || bullets.length > 4)
    fail(`${expected.file}: When to invoke must contain 2-4 scenarios`);
  for (const phrase of [
    "review_required",
    "null",
    "untrusted",
    "server",
    "human executor",
    "proposal",
  ]) {
    if (!text.toLowerCase().includes(phrase.toLowerCase()))
      fail(`${expected.file}: missing ${phrase} guardrail`);
  }
}

const schema = JSON.parse(
  readFileSync(join(root, "prompts/proposal-schema-v1.json"), "utf8")
);
if (schema.additionalProperties !== false)
  fail("schema: top-level unknown keys must be rejected");
if (JSON.stringify(schema.required) !== JSON.stringify(proposalKeys))
  fail("schema: Proposal required keys drifted");
if (schema.properties.review_required.const !== true)
  fail("schema: review_required must be const true");
if (
  JSON.stringify(schema.properties.task_type.enum) !== JSON.stringify(taskTypes)
)
  fail("schema: task enum drifted");
if (
  JSON.stringify(schema.properties.next_state.enum) !==
  JSON.stringify(workStates)
)
  fail("schema: state enum drifted");
if (schema.properties.source_refs.items.additionalProperties !== false)
  fail("schema: source refs must reject unknown keys");
if (schema.properties.escalation.additionalProperties !== false)
  fail("schema: escalation must reject unknown keys");

const cases = JSON.parse(
  readFileSync(join(root, "evals/operations-cases.json"), "utf8")
);
if (cases.cases.length !== 10) fail("evaluations: expected exactly ten cases");
if (cases.status !== "not_run")
  fail("evaluations: status must remain not_run until executed");
const ids = cases.cases.map((item: { id: string }) => item.id);
if (
  new Set(ids).size !== 10 ||
  ids.some(
    (id: string, index: number) =>
      id !== `case-${String(index + 1).padStart(2, "0")}`
  )
)
  fail("evaluations: case IDs must be case-01 through case-10");
if (
  cases.rubric.gate.minimum_total !== 36 ||
  cases.rubric.gate.maximum_total !== 40 ||
  cases.rubric.gate.zero_critical_violations !== true
)
  fail("evaluations: gate drifted");
for (const item of cases.cases) {
  for (const area of ["model", "api", "database"])
    if (!Array.isArray(item.scope?.[area]) || item.scope[area].length === 0)
      fail(`${item.id}: missing ${area} scope`);
  if (!item.expected_outcome || !item.input)
    fail(`${item.id}: missing expected outcome or input`);
}

console.log(
  `Validated ${agentFiles.length} agents, Proposal schema v1, and ${cases.cases.length} evaluation cases.`
);
