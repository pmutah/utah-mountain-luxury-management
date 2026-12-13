import { appendFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { routeTask } from "./tiers";
import type { EscalationLog, TaskKind } from "./types";

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  if (index < 0) return undefined;
  return process.argv[index + 1];
}

function has(name: string): boolean {
  return process.argv.includes(name);
}

const repoRoot = join(import.meta.dirname, "..", "..");
const logPath = arg("--log") ?? join(repoRoot, "state", "model-router-escalations.jsonl");
const logged: EscalationLog[] = [];

function log(entry: EscalationLog): void {
  logged.push(entry);
  mkdirSync(dirname(logPath), { recursive: true });
  appendFileSync(logPath, `${JSON.stringify(entry)}\n`);
}

const kindArg = arg("--kind");
const kind = kindArg === "fast" || kindArg === "tools" || kindArg === "reason" ? (kindArg as TaskKind) : undefined;
const complexityRaw = Number(arg("--complexity"));
const complexity = complexityRaw >= 1 && complexityRaw <= 5 ? (complexityRaw as 1 | 2 | 3 | 4 | 5) : undefined;
const prompt = arg("--prompt") ?? arg("--task") ?? "Answer the Utah Mountain Luxury question.";

const decision = routeTask(
  {
    prompt,
    kind,
    complexity,
    tier1Insufficient: has("--escalate"),
    justification: arg("--justification"),
  },
  { log },
);

console.log(JSON.stringify({ ...decision, logPath: logged.length ? logPath : null }, null, 2));
