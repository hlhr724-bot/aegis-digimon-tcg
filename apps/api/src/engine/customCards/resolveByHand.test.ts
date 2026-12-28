import { byHandTools } from "@aegis/shared/customCards/byHandTools";
import { validateCustomScript } from "@aegis/shared/customCards/script/validateCustomScript";
import type { DecisionRequest } from "@aegis/shared/protocol/events";
import { CardKind } from "@aegis/shared/schema/enums";
import { describe, expect, it, onTestFinished } from "vitest";
import { explainDecisionAnswer } from "#api/bot/decisions/explainDecisionAnswer";
import { runBotMatch } from "#api/bot/matchHarness";
import { DEFAULT_BOT_PROFILE } from "#api/bot/profiles";
import { checkCustomBuild } from "#api/engine/customCards/checkCustomBuild";
import { validateDecklist } from "#api/engine/deckValidation";
import type { SeatSpec } from "#api/engine/scenario/types";
import { RED_DECK } from "#api/engine/testDecks";
import { buildCustomPayload } from "#api/engine/testkit/buildCustomPayload";
import { loadCustomPayload } from "#api/engine/testkit/loadCustomPayload";
import { setupCustomScriptMatch } from "#api/engine/testkit/setupCustomScriptMatch";
import "#api/cards/index";

const sentence = "[On Play] Trade places with the moon.";
const byHandEffect = { trigger: "OnPlay", description: sentence, actions: [{ kind: "ResolveByHand" }] };
const deck = ["BT1-009", "BT1-010", "BT1-011", "BT1-012"];
const longDeck = Array<string>(30).fill("BT1-009");

type Boards = { own?: SeatSpec; opponent?: SeatSpec };

async function openWindow({ own, opponent }: Boards = {}) {
  const match = setupCustomScriptMatch({
    cards: { moon: { effects: [byHandEffect] }, other: {} },
    board: ({ moon }) => ({
      0: { deck, ...own, hand: [{ card: moon, as: "moon" }, ...(own?.hand ?? [])] },
      1: { deck, ...opponent },
    }),
  });
  await match.play("moon");

  function getWindow(): DecisionRequest | undefined {
    const request = match.decisions.at(-1)?.req;
    return request?.options?.selectionContext === "resolveByHand" &&
      match.state.pendingDecision?.decisionId === request.decisionId
      ? request
      : undefined;
  }

  async function choose(label: string): Promise<void> {
    const request = getWindow()!;
    const optionIndex = request.options!.choices!.indexOf(label);
    expect(optionIndex).toBeGreaterThanOrEqual(0);
    expect(
      match.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: request.decisionId,
        response: { kind: "chooseOption", optionIndex },
      }),
    ).toEqual({ ok: true });
    await match.resolve();
  }

  return { ...match, choose, getWindow, player: match.state.players[0]!, rival: match.state.players[1]! };
}

describe("a sentence resolved by hand", () => {
  it.each(byHandTools.map(({ label, action }) => [label, action] as const))(
    "offers a tool custom scripts may also use: %s",
    (_, action) => {
      expect(validateCustomScript({ effects: [{ trigger: "OnPlay", actions: [action] }] })).toMatchObject({
        isValid: true,
      });
    },
  );

  it("shows the printed sentence, runs the chosen steps and closes on Done", async () => {
    const match = await openWindow();
    expect(match.getWindow()).toMatchObject({
      seat: 0,
      kind: "chooseOption",
      options: { effectText: sentence, declineIndex: 0, choices: ["Done", ...byHandTools.map(({ label }) => label)] },
    });
    expect(match.state.pendingDecision?.byHandSentence).toBe(sentence);
    await match.choose("Draw 1 card");
    expect(match.player.hand).toHaveLength(1);
    await match.choose("Done");
    expect(match.getWindow()).toBeUndefined();
    expect(match.state.pendingDecision).toBeUndefined();
    expect(match.events.filter(({ kind }) => kind === "effectOptionChosen")).toEqual([
      expect.objectContaining({ clause: sentence, isByHand: true }),
      expect.objectContaining({ clause: "Draw 1 card" }),
    ]);
  });

  it("closes by itself after 20 steps", async () => {
    const match = await openWindow({ own: { deck: longDeck } });
    for (let step = 0; step < 20; step += 1) {
      await match.choose("Draw 1 card");
    }
    expect(match.getWindow()).toBeUndefined();
    expect(match.player.hand).toHaveLength(20);
  });

  it("closes as Done when the player runs out of time", async () => {
    const match = await openWindow();
    match.engine.expireTurnClock(0);
    await match.resolve();
    expect(match.getWindow()).toBeUndefined();
    expect(match.player.hand).toHaveLength(0);
  });

  it("is closed at once by a bot", async () => {
    const match = await openWindow();
    const { intent } = explainDecisionAnswer({
      view: undefined,
      request: match.getWindow()!,
      profile: DEFAULT_BOT_PROFILE,
    });
    expect(intent).toMatchObject({ response: { kind: "chooseOption", optionIndex: 0 } });
  });

  it.each<[label: string, boards: Boards, read: (match: Awaited<ReturnType<typeof openWindow>>) => unknown, unknown]>([
    ["Gain 1 memory", {}, ({ state }) => state.memory, 3],
    ["Lose 1 memory", {}, ({ state }) => state.memory, 1],
    ["Suspend 1 card", {}, ({ player }) => player.battleArea[0]?.isSuspended, true],
    [
      "Unsuspend 1 card",
      { opponent: { battleArea: [{ card: "BT1-010", as: "target", suspended: true }] } },
      ({ perm }) => perm("target").isSuspended,
      false,
    ],
    ["Delete 1 Digimon", {}, ({ player }) => player.battleArea.length, 0],
    ["Give 1 Digimon +1000 DP for the turn", {}, ({ player }) => player.battleArea[0]?.currentDP, 4000],
    ["Give 1 Digimon -1000 DP for the turn", {}, ({ player }) => player.battleArea[0]?.currentDP, 2000],
    ["Return 1 card on the field to its owner's hand", {}, ({ player }) => player.hand.length, 1],
    ["Return 1 card on the field to the bottom of its owner's deck", {}, ({ player }) => player.deck.length, 5],
    ["Trash 1 card from your hand", { own: { hand: ["BT1-012"] } }, ({ player }) => player.trash.length, 1],
    ["Trash the top card of your deck", {}, ({ player }) => [player.deck.length, player.trash.length], [3, 1]],
    ["Add 1 card from your trash to your hand", { own: { trash: ["BT1-012"] } }, ({ player }) => player.hand.length, 1],
    [
      "Play 1 card from your hand or trash without paying the cost",
      { own: { trash: ["BT1-009"] } },
      ({ player, state }) => [player.battleArea.length, state.memory],
      [2, 2],
    ],
    [
      "Play 1 card from your hand or trash without paying the cost",
      { own: { hand: ["BT1-009"] } },
      ({ player, state }) => [player.battleArea.length, state.memory],
      [2, 2],
    ],
    [
      "Trash your top security card",
      { own: { security: ["BT1-009", "BT1-010"] } },
      ({ player }) => player.security.length,
      1,
    ],
    [
      "Trash your opponent's top security card",
      { opponent: { security: ["BT1-009", "BT1-010"] } },
      ({ rival }) => rival.security.length,
      1,
    ],
    ["Add the top card of your deck to your security", {}, ({ player }) => player.security.length, 1],
  ])("lets the player: %s", async (label, boards, read, expected) => {
    const match = await openWindow(boards);
    await match.choose(label);
    expect(read(match)).toEqual(expected);
    expect(match.getWindow()).toBeDefined();
  });

  it("goes on after a tool finds nothing to act on", async () => {
    const match = await openWindow();
    await match.choose("Add 1 card from your trash to your hand");
    await match.choose("Unsuspend 1 card");
    expect(match.getWindow()).toBeDefined();
  });

  it("changes nothing on a Digimon that is immune and goes on", async () => {
    const match = await openWindow({ opponent: { battleArea: [{ card: "EX2-007", as: "immune" }] } });
    await match.choose("Return 1 card on the field to its owner's hand");
    expect(match.player.battleArea).toHaveLength(0);
    const { currentDP } = match.perm("immune");
    await match.choose("Give 1 Digimon -1000 DP for the turn");
    expect(match.perm("immune").currentDP).toBe(currentDP);
    await match.choose("Delete 1 Digimon");
    expect(match.rival.battleArea).toHaveLength(1);
    expect(match.getWindow()).toBeDefined();
  });

  it("lets bots finish a match with it", async () => {
    const payload = buildCustomPayload({ cards: Array(4).fill({ effects: [byHandEffect] }) });
    onTestFinished(loadCustomPayload(payload).release);
    const customCards = payload.cards.flatMap(({ definition }) => Array<string>(4).fill(definition.cardId));
    const deck = { ...RED_DECK, mainDeck: [...customCards, ...RED_DECK.mainDeck.slice(customCards.length)] };
    expect(validateDecklist(deck, { customBuild: payload })).toEqual({ ok: true });
    const result = await runBotMatch({
      seed: 11,
      seats: [{ deck }, { deck }],
      customMatch: { builds: [payload] },
      captureEvents: true,
    });
    expect(result).toMatchObject({ errors: [], timedOut: false });
    expect(result.reason).not.toBe("stalled");
    expect(JSON.stringify(result.events)).toContain('"isByHand":true');
  });

  it("counts a card with one sentence by hand and one printed only as scripted", () => {
    const printedOnly = "[Your Turn] Smile.";
    const payload = buildCustomPayload({
      cards: [
        { facts: { effectText: `${sentence}\n${printedOnly}` }, effects: [byHandEffect], printedOnly: [printedOnly] },
      ],
    });
    expect(payload.cards[0]!.definition.custom).toMatchObject({
      isScripted: true,
      byHand: [sentence],
      printedOnly: [printedOnly],
    });
    expect(checkCustomBuild(payload)).toMatchObject({ definitions: [{ kinds: [CardKind.Digimon] }] });
  });
});
