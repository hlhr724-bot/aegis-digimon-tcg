import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";
import { getSuggestionIndex } from "#api/customCards/suggestion/getSuggestionIndex";
import { suggestScript } from "#api/customCards/suggestion/suggestScript";
import { setupCustomScriptMatch } from "#api/engine/testkit/setupCustomScriptMatch";
import { CardKind } from "@aegis/shared/schema/enums";
import { describe, expect, it, vi } from "vitest";
import "#api/cards/index";

vi.setConfig({ testTimeout: 120_000 });

const tidefolk = { types: ["Tidefolk"] };
const outsider = { types: ["Ash Court"] };
const tamer = { kind: CardKind.Tamer, level: undefined, dp: undefined };

async function readPrinted(effectText: string) {
  const { script, clauses } = await suggestScript({ index: await getSuggestionIndex(), request: { effectText } });
  expect(clauses).toMatchObject([{ match: "combined" }]);
  return { effectText, effects: (JSON.parse(script ?? "{}") as ScriptPiece).effects };
}

function getCardIds(cards: Iterable<{ cardId: string }>): string[] {
  return [...cards].map(({ cardId }) => cardId);
}

describe("custom cards whose script was assembled from known parts", () => {
  it.each([
    ["tidefolk", 3, 1, 1],
    ["outsider", 2, 0, 1],
  ] as const)(
    "pay a cost with a matching card before both rewards: %s in hand",
    async (kept, memory, trashed, handSize) => {
      const source = await readPrinted(
        "[On Play] By trashing 1 card with the [Tidefolk] trait or [Mournmon] in its text from your hand, <Draw 1> and gain 1 memory.",
      );
      const match = setupCustomScriptMatch({
        cards: { source, tidefolk, outsider },
        board: (cardIds) => ({
          0: { hand: [{ card: cardIds.source, as: "source" }, cardIds[kept]], deck: ["BT1-009", "BT1-010"] },
          1: {},
        }),
      });
      await match.play("source");
      const [player] = match.state.players;
      expect(match.state.memory).toBe(memory);
      expect(player!.trash).toHaveLength(trashed);
      expect(player!.hand).toHaveLength(handSize);
      expect(getCardIds(player!.hand).includes(match.cardIds[kept])).toBe(trashed === 0);
    },
  );

  it("add only a card with the custom trait from the revealed cards and trash the rest", async () => {
    const source = await readPrinted(
      "[On Play] Reveal the top 3 cards of your deck. Add 1 [Tidefolk] trait card among them to the hand. Trash the rest.",
    );
    const match = setupCustomScriptMatch({
      cards: { source, tidefolk, outsider },
      board: (cardIds) => ({
        0: {
          hand: [{ card: cardIds.source, as: "source" }],
          deck: [cardIds.outsider, cardIds.tidefolk, cardIds.outsider, "BT1-009"],
        },
        1: {},
      }),
    });
    await match.play("source");
    const [player] = match.state.players;
    expect(getCardIds(player!.hand)).toEqual([match.cardIds.tidefolk]);
    expect(getCardIds(player!.trash)).toEqual([match.cardIds.outsider, match.cardIds.outsider]);
    expect(player!.deck).toHaveLength(1);
  });

  it("play only a card with the custom trait within the cost limit from hand or trash", async () => {
    const source = await readPrinted(
      "[On Play] You may play 1 [Tidefolk] trait card with a play cost of 5 or less from your hand or trash without paying the cost.",
    );
    const match = setupCustomScriptMatch({
      cards: { source, tidefolk, outsider, expensive: { ...tidefolk, playCost: 6 } },
      board: (cardIds) => ({
        0: {
          hand: [{ card: cardIds.source, as: "source" }, cardIds.outsider, cardIds.expensive],
          trash: [cardIds.tidefolk],
        },
        1: {},
      }),
    });
    await match.play("source");
    const [player] = match.state.players;
    expect(getCardIds([...player!.battleArea].map(({ topCard }) => topCard))).toEqual([
      match.cardIds.source,
      match.cardIds.tidefolk,
    ]);
    expect(getCardIds(player!.hand)).toEqual([match.cardIds.outsider, match.cardIds.expensive]);
    expect(player!.trash).toHaveLength(0);
    expect(match.state.memory).toBe(2);
  });

  it("trash the top of the deck and then delete an opponent's Digimon within the level limit", async () => {
    const source = await readPrinted(
      "[On Play] Trash the top 3 cards of your deck. Then, you may delete 1 of your opponent's level 4 or lower Digimon.",
    );
    const match = setupCustomScriptMatch({
      cards: { source, low: { level: 4 }, high: { level: 5 } },
      board: (cardIds) => ({
        0: { hand: [{ card: cardIds.source, as: "source" }], deck: Array<string>(4).fill("BT1-009") },
        1: { battleArea: [cardIds.high, cardIds.low] },
      }),
    });
    await match.play("source");
    const [player, opponent] = match.state.players;
    expect(player!.trash).toHaveLength(3);
    expect(getCardIds([...opponent!.battleArea].map(({ topCard }) => topCard))).toEqual([match.cardIds.high]);
  });

  it.each([
    [1, 2],
    [2, 3],
  ])("check a condition inside a chain with %i Tamers: %i memory", async (count, memory) => {
    const source = await readPrinted("[On Play] <Draw 1>. Then, if you have 2 or more Tamers, gain 1 memory.");
    const match = setupCustomScriptMatch({
      cards: { source, tamer },
      board: (cardIds) => ({
        0: {
          battleArea: Array<string>(count).fill(cardIds.tamer),
          hand: [{ card: cardIds.source, as: "source" }],
          deck: ["BT1-009", "BT1-010"],
        },
        1: {},
      }),
    });
    await match.play("source");
    expect(match.state.players[0]!.hand).toHaveLength(1);
    expect(match.state.memory).toBe(memory);
  });
});
