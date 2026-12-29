import { CardKind } from "@aegis/shared/schema/enums";
import { expect, it } from "vitest";
import { checkCustomBuild } from "#api/engine/customCards/checkCustomBuild";
import { buildCustomPayload } from "#api/engine/testkit/buildCustomPayload";

it("counts a card with one scripted sentence and one printed only as scripted", () => {
  const sentence = "[On Play] ＜Draw 1＞";
  const printedOnly = "[Your Turn] Smile.";
  const draw = { kind: "Draw", controller: "mine", amount: 1 };
  const payload = buildCustomPayload({
    cards: [
      {
        facts: { effectText: `${sentence}\n${printedOnly}` },
        effects: [{ trigger: "OnPlay", description: sentence, actions: [draw] }],
        printedOnly: [printedOnly],
      },
    ],
  });
  expect(payload.cards[0]!.definition.custom).toMatchObject({ isScripted: true, printedOnly: [printedOnly] });
  expect(checkCustomBuild(payload)).toMatchObject({ definitions: [{ kinds: [CardKind.Digimon] }] });
});
