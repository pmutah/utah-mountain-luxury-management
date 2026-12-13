import { REASONING_PATTERN, UML_POLICY } from "./policies";
import type { EscalationLog, RouteDecision, RouteRequest, ScoreCard, TaskKind } from "./types";

const FAST =
  /\b(format(?:ting)?|typo|rename|list files|where is|what file|copy the|navigate|click|lookup|look up|spelling)\b/i;
const TOOLS =
  /\b(implement|refactor|write the code|edit the|fix the|patch|deploy|browser|api route|tool call|run the tests?|unit test)\b/i;
const REASON = REASONING_PATTERN;

const KIND_LABEL: Record<TaskKind | "escalate", string> = {
  fast: "Simple chore (Composer 2.5)",
  tools: "Tool-calling (Grok 4.7 Extra High)",
  reason: "UML reasoning (Grok 4.7 Extra High)",
  escalate: "Escalation disabled (Grok 4.7 Extra High)",
};

/** Cursor chat models still in use. Every other slug is disabled. */
const COMPOSER = { modelId: "composer-2.5", cursorModel: "composer-2.5", label: "Composer 2.5" };
const GROK = { modelId: "grok-4.7-xhigh", cursorModel: "grok-4.7-xhigh", label: "Grok 4.7 Extra High" };

const PIN: Record<TaskKind | "escalate", { modelId: string; cursorModel: string; label: string }> = {
  fast: COMPOSER,
  tools: GROK,
  reason: GROK,
  escalate: GROK,
};

export type RouteOptions = {
  now?: Date;
  log?: (entry: EscalationLog) => void;
};

/** Deterministic kind. No model is called. Escalation cannot leave Grok 4.7 Extra High. */
export function classifyTask(req: RouteRequest): { kind: TaskKind; refused: boolean; holdNote?: string } {
  if (req.tier1Insufficient) {
    return {
      kind: "reason",
      refused: true,
      holdNote: "Escalation is disabled. Only Composer 2.5 and Grok 4.7 Extra High are active.",
    };
  }
  if (req.kind) return { kind: req.kind, refused: false };
  const prompt = req.prompt ?? "";
  if (REASON.test(prompt)) return { kind: "reason", refused: false };
  if (TOOLS.test(prompt)) return { kind: "tools", refused: false };
  if (FAST.test(prompt) && prompt.length < 4_000) return { kind: "fast", refused: false };
  if (/\b(stop.{0,40}escalat|needs? a smarter model)\b/i.test(prompt)) {
    return {
      kind: "reason",
      refused: false,
      holdNote: "Escalation is disabled. Staying on Grok 4.7 Extra High.",
    };
  }
  return { kind: "reason", refused: false };
}

export function scoreRequest(req: RouteRequest): ScoreCard {
  const prompt = req.prompt ?? "";
  let complexity = 3;
  let reason = "Ordinary UML chat. Policy bias keeps it on Grok 4.7 Extra High.";
  if (req.complexity) {
    complexity = req.complexity;
    reason = "Caller supplied complexity.";
  } else if (REASON.test(prompt) || prompt.length > 4_000) {
    complexity = 4;
    reason = "Partner, tax, construction, or a long UML request.";
  } else if (TOOLS.test(prompt)) {
    complexity = 3;
    reason = "Tool-calling work on the dashboard or the repo.";
  } else if (FAST.test(prompt)) {
    complexity = 1;
    reason = "Simple lookup, format, or click.";
  }
  const adjusted = clamp(complexity + UML_POLICY.complexityBias);
  const confidence = prompt.trim() ? 0.82 : 0.5;
  return {
    complexity: adjusted,
    confidence,
    critical: adjusted >= 5,
    reason,
  };
}

export function routeTask(req: RouteRequest, opts: RouteOptions = {}): RouteDecision {
  const now = opts.now ?? new Date();
  const classified = classifyTask(req);
  const score = scoreRequest(req);
  const warnings: string[] = [];
  if (classified.holdNote) warnings.push(classified.holdNote);
  if (classified.refused) {
    warnings.push("Escalation refused: Gemini Neon High is disabled. Staying on Grok 4.7 Extra High.");
  }
  if (score.confidence < UML_POLICY.minConfidence) {
    warnings.push("Low-confidence route. Staying on Grok 4.7 Extra High.");
  }

  const escalate = false;
  const kind = classified.kind;
  const pin = PIN[kind];

  if (escalate && req.justification?.trim()) {
    opts.log?.({
      at: now.toISOString(),
      from: "reason",
      to: "escalate",
      modelId: pin.modelId,
      cursorModel: pin.cursorModel,
      justification: req.justification.trim(),
    });
  }

  return {
    project: "uml",
    kind,
    kindLabel: KIND_LABEL[kind],
    modelId: pin.modelId,
    cursorModel: pin.cursorModel,
    label: pin.label,
    escalated: Boolean(escalate),
    escalationRefused: classified.refused,
    score,
    warnings,
    reason: [score.reason, `${pin.label} is pinned for this chat task.`, classified.holdNote]
      .filter(Boolean)
      .join(" "),
  };
}

function clamp(value: number): 1 | 2 | 3 | 4 | 5 {
  const rounded = Math.round(value);
  if (rounded <= 1) return 1;
  if (rounded >= 5) return 5;
  return rounded as 1 | 2 | 3 | 4 | 5;
}
