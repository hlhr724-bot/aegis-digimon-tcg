import { describe, expect, it } from "vitest";
import { customCardFacts } from "#api/customCards/createCardBody.fixture";
import { reviewCustomCard } from "#api/customCards/reviewCustomCard";

const blockedDraw = { kind: "Draw", controller: "mine", amount: 1, raw: "fuck" };
const getScript = (effectCount: number) =>
  JSON.stringify({ effects: Array(effectCount).fill({ trigger: "OnPlay", actions: [blockedDraw] }) });

describe("reviewing the script of a custom card", () => {
  it("refuses blocked text in a script that can be published", () => {
    expect(() => reviewCustomCard({ facts: customCardFacts, script: getScript(1) })).toThrow("name_not_allowed");
  });

  it("reports the problems of a script over the limits without reading its texts", () => {
    const { compiled, scriptProblems } = reviewCustomCard({ facts: customCardFacts, script: getScript(500) });
    expect(compiled).toBeNull();
    expect(scriptProblems).not.toHaveLength(0);
  });
});
