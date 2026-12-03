import "dotenv/config";
import { readFile, writeFile } from "node:fs/promises";
import { parseCandidates } from "../server/research/prompt";
import { assembleEvidence } from "../server/research/service";

// Integration evidence only. Never imported by the application and never calls an LLM.
const receipt = JSON.parse(
  await readFile(
    new URL("../evals/live-search-pilot-2026-12-03.json", import.meta.url),
    "utf8"
  )
);
const candidates = parseCandidates(receipt.choices?.[0]?.message?.content);
const input = {
  question:
    "What are the CMS-0057-F prior authorization decision timeframes and payer scope?",
  country: "US" as const,
  sourceUrls: [],
};
const result = await assembleEvidence(
  input,
  candidates,
  "live-search",
  receipt.model ?? null
);
await writeFile(
  new URL("../evals/live-source-verification-2026-12-03.json", import.meta.url),
  JSON.stringify(
    {
      verificationMethod:
        "Real search candidate replay; fresh source downloads; no additional model call",
      result,
    },
    null,
    2
  ) + "\n"
);
console.log(
  "Fresh source verification:",
  result.status,
  "accepted",
  result.evidence.length,
  "rejected",
  result.rejectedSources
);
if (result.evidence.length !== candidates.length) process.exitCode = 1;
