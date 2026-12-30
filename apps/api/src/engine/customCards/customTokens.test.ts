import { CardColor } from "@aegis/shared/schema/enums";
import { expect, it } from "vitest";
import { acquireCustomBuild } from "#api/engine/customCards/acquireCustomBuild";
import { buildCustomPayload } from "#api/engine/testkit/buildCustomPayload";
import { advance } from "#api/engine/testkit/advance";
import { setupCustomScriptMatch } from "#api/engine/testkit/setupCustomScriptMatch";

const OFFICIAL_DIGIMON = "BT1-009";
const playMinnow = { kind: "PlayCustomToken", customTokens: ["Minnow"], count: 2, payCost: false };

function setupTokenMatch(placedAs?: "opponentDigimon") {
  return setupCustomScriptMatch({
    cards: {
      caller: {
        effectText: "[On Play] Play 2 [Minnow] Tokens without paying the cost.",
        effects: [{ trigger: "OnPlay", actions: [{ ...playMinnow, ...(placedAs && { placedAs }) }] }],
      },
      minnow: {
        name: "Minnow",
        isToken: true,
        level: undefined,
        playCost: undefined,
        dp: 2000,
        colors: [CardColor.Blue],
        effectText: "[On Deletion] Draw 1 card.",
        effects: [{ trigger: "OnDeletion", actions: [{ kind: "Draw", controller: "mine", amount: 1 }] }],
      },
    },
    board: (ids) => ({
      0: { hand: [{ card: ids.caller, as: "caller" }], deck: Array(6).fill(OFFICIAL_DIGIMON) },
      1: { deck: Array(6).fill(OFFICIAL_DIGIMON) },
    }),
  });
}

it("plays Tokens of the set, which act on their own effects and leave the game", async () => {
  const match = setupTokenMatch();
  await match.play("caller");
  const [player] = match.state.players;
  const tokens = player!.battleArea.filter(({ topCard }) => topCard.cardId === match.cardIds.minnow);
  expect(tokens.map(({ currentDP }) => currentDP)).toEqual([2000, 2000]);
  const hand = player!.hand.length;
  await advance(match.engine).verb.deletePermanent([tokens[0]!.permanentId], "byEffect");
  await match.resolve();
  expect(player!.hand).toHaveLength(hand + 1);
  expect(player!.trash.map(({ cardId }) => cardId)).not.toContain(match.cardIds.minnow);
  expect(player!.battleArea).toHaveLength(2);
});

it("places a Token of the set in the opponent's area", async () => {
  const match = setupTokenMatch("opponentDigimon");
  await match.play("caller");
  expect(match.state.players[1]!.battleArea.map(({ topCard }) => topCard.cardId)).toEqual([
    match.cardIds.minnow,
    match.cardIds.minnow,
  ]);
});

it("refuses a version with two Tokens of the same name or with an unknown Token", () => {
  const token = { facts: { name: "Minnow", isToken: true as const } };
  const caller = { facts: { effectText: "[On Play] Play" }, effects: [{ trigger: "OnPlay", actions: [playMinnow] }] };
  expect(acquireCustomBuild(buildCustomPayload({ cards: [token, token] }))).toMatchObject({ reason: "duplicate_card" });
  expect(acquireCustomBuild(buildCustomPayload({ cards: [caller] }))).toMatchObject({ reason: "invalid_script" });
});
