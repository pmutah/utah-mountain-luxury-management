export type TaskKind = "fast" | "tools" | "reason";

export type RouteRequest = {
  prompt?: string;
  /** When set, the caller pins the kind. Escalation still requires a justification. */
  kind?: TaskKind;
  complexity?: 1 | 2 | 3 | 4 | 5;
  /** Ignored for model choice. Escalation models are disabled. */
  tier1Insufficient?: boolean;
  justification?: string;
};

export type ScoreCard = {
  complexity: 1 | 2 | 3 | 4 | 5;
  confidence: number;
  critical: boolean;
  reason: string;
};

export type EscalationLog = {
  at: string;
  from: "reason";
  to: "escalate";
  modelId: string;
  cursorModel: string;
  justification: string;
};

export type RouteDecision = {
  project: "uml";
  kind: TaskKind | "escalate";
  kindLabel: string;
  modelId: string;
  cursorModel: string;
  label: string;
  escalated: boolean;
  escalationRefused: boolean;
  score: ScoreCard;
  warnings: string[];
  reason: string;
};
