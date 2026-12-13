import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { UML_POLICY } from "./policies";
import { routeTask, scoreRequest } from "./tiers";

describe("UML chat policy", () => {
  it("uses the shared UML bias and confidence floor", () => {
    assert.equal(UML_POLICY.project, "uml");
    assert.equal(UML_POLICY.complexityBias, 1);
    assert.equal(UML_POLICY.minConfidence, 0.7);
  });

  it("keeps a blank prompt on Grok 4.7 Extra High", () => {
    const scored = scoreRequest({ prompt: "   " });
    assert.ok(scored.confidence < UML_POLICY.minConfidence);
    const decision = routeTask({ prompt: "   " });
    assert.equal(decision.cursorModel, "grok-4.7-xhigh");
    assert.equal(decision.escalated, false);
    assert.match(decision.warnings.join(" "), /Low-confidence/);
  });
});

describe("chat task selection", () => {
  it("sends a lookup or click to Composer 2.5", () => {
    const decision = routeTask({ prompt: "Where is the ranch expense form?" });
    assert.equal(decision.kind, "fast");
    assert.equal(decision.cursorModel, "composer-2.5");
  });

  it("sends code and dashboard tool work to Grok 4.7 Extra High", () => {
    const decision = routeTask({ prompt: "Implement the expense save handler and run the tests." });
    assert.equal(decision.kind, "tools");
    assert.equal(decision.cursorModel, "grok-4.7-xhigh");
  });

  it("sends pricing, promotions, listings, and channel strategy to Grok 4.7 Extra High", () => {
    const prompts = [
      "Configure pricing on the River listing.",
      "Run a promotion for the weekend.",
      "What revenue should this month produce?",
      "Make the listings as full as possible.",
      "Fill out the Airbnb and VRBO pages.",
      "Review competition and strategy before we change the rate.",
    ];
    for (const prompt of prompts) {
      const decision = routeTask({ prompt });
      assert.equal(decision.kind, "reason", prompt);
      assert.equal(decision.cursorModel, "grok-4.7-xhigh", prompt);
    }
  });

  it("keeps a promotion on Grok 4.7 Extra High when the sentence also says implement", () => {
    const decision = routeTask({ prompt: "Implement the promotion for the listing." });
    assert.equal(decision.kind, "reason");
    assert.equal(decision.cursorModel, "grok-4.7-xhigh");
  });

  it("sends partner, tax, and construction judgment to Grok 4.7 Extra High", () => {
    const decision = routeTask({
      prompt: "Split the Todd construction receipt with Brandon after the management fee.",
    });
    assert.equal(decision.kind, "reason");
    assert.equal(decision.cursorModel, "grok-4.7-xhigh");
    assert.equal(decision.project, "uml");
  });

  it("defaults an ordinary question to Grok 4.7 Extra High", () => {
    const decision = routeTask({ prompt: "How does the River House month view work?" });
    assert.equal(decision.cursorModel, "grok-4.7-xhigh");
  });

  it("refuses escalation words without leaving Grok 4.7 Extra High", () => {
    const decision = routeTask({ prompt: "This needs a smarter model." });
    assert.equal(decision.cursorModel, "grok-4.7-xhigh");
    assert.equal(decision.escalated, false);
    assert.match(decision.warnings.join(" "), /Escalation is disabled/);
  });

  it("does not escalate even with tier1Insufficient and a justification", () => {
    const logs: string[] = [];
    const refused = routeTask({ prompt: "Revisit the partner split.", tier1Insufficient: true });
    assert.equal(refused.escalationRefused, true);
    assert.equal(refused.cursorModel, "grok-4.7-xhigh");
    assert.equal(refused.escalated, false);

    const decision = routeTask(
      {
        prompt: "Revisit the partner split.",
        tier1Insufficient: true,
        justification: "The first pass dropped the 20% management fee.",
      },
      { log: (entry) => logs.push(entry.cursorModel) },
    );
    assert.equal(decision.cursorModel, "grok-4.7-xhigh");
    assert.equal(decision.escalated, false);
    assert.deepEqual(logs, []);
    assert.doesNotMatch(decision.cursorModel, /gemini|composer-2.5-fast/);
  });
});
