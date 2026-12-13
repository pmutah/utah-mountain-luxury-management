/**
 * Same UML numbers the ADESA shared router stores for Utah Mountain Luxury.
 * Bias +1 keeps an ordinary chat on Grok 4.7 Extra High. The floor is recorded
 * on the score card. It does not swap the pinned Cursor slug.
 */
export const UML_POLICY = {
  project: "uml" as const,
  label: "Utah Mountain Luxury",
  complexityBias: 1,
  minConfidence: 0.7,
  reliabilityWeight: 0.05,
  spendLiftScale: 1,
  costCeiling: "unlimited" as const,
};

/**
 * Marks a chat as reasoning. Checked before the tool and fast patterns.
 * Pricing, promotions, revenue, listings, Airbnb, VRBO, competition, and strategy
 * stay on Grok 4.7 Extra High. There is no separate model for them.
 */
export const REASONING_PATTERN =
  /\b(partner|waterfall|50\/50|management fee|tax|construction|phase|pricing|doctrine|reconcil|architecture|split|receipt|brandon|todd|stephanie|promotions?|revenue|listings?|airbnb|vrbo|competition|strateg(?:y|ies))\b/i;
