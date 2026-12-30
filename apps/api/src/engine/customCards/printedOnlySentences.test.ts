import { CardKind } from "@aegis/shared/schema/enums";
import { expect, it, onTestFinished } from "vitest";
import { checkCustomBuild } from "#api/engine/customCards/checkCustomBuild";
import { buildCustomPayload } from "#api/engine/testkit/buildCustomPayload";
import { assertNoLoudGap, drainMicrotasks, setupEngine } from "#api/engine/testkit/harness";
import { loadCustomPayload } from "#api/engine/testkit/loadCustomPayload";
import "#api/cards/index";

it.each([0, 1])("skips printed-only text without prompting and draws %i scripted cards on play", async (draws) => {
  const sentence = "[On Play] ＜Draw 1＞";
  const printedOnly = "[On Play] Name a card. If it matches the top card of your deck, gain 1 memory.";
  const draw = { kind: "Draw", controller: "mine", amount: 1 };
  const payload = buildCustomPayload({
    cards: [
      {
        facts: { playCost: 2, effectText: draws ? `${printedOnly}\n${sentence}` : printedOnly },
        effects: draws ? [{ trigger: "OnPlay", description: sentence, actions: [draw] }] : [],
        printedOnly: [printedOnly],
      },
    ],
  });
  const { cardId, custom } = payload.cards[0]!.definition;
  expect(custom).toMatchObject({ isScripted: true, printedOnly: [printedOnly] });
  expect(checkCustomBuild(payload)).toMatchObject({ definitions: [{ kinds: [CardKind.Digimon] }] });
  onTestFinished(loadCustomPayload(payload).release);
  const match = setupEngine(
    { 0: { hand: [{ card: cardId, as: "source" }], deck: ["BT1-009", "BT1-010"] }, 1: {} },
    { customMatch: { builds: [payload] }, keepTurnOpenWithoutActions: true },
  );
  match.state.memory = 5;
  await match.ready();
  expect(match.engine.applyIntent(0, { type: "playCard", instanceId: match.inst("source").instanceId })).toEqual({
    ok: true,
  });
  await drainMicrotasks();
  const player = match.state.players[0]!;
  expect(player.battleArea[0]!.topCard.cardId).toBe(cardId);
  expect(player.hand).toHaveLength(draws);
  expect(player.deck).toHaveLength(2 - draws);
  expect(match.state.memory).toBe(3);
  expect(match.decisions).toHaveLength(0);
  expect(match.engine.customMatch?.failure).toBeUndefined();
  assertNoLoudGap(match);
});
