import { expect, it } from "vitest";
import { getCardDefinition } from "@aegis/shared/cards/registry";
import { EffectTiming } from "@aegis/shared/schema/enums";
import "#api/cards/index";
import { advance } from "#api/engine/testkit/advance";
import { setupScenario } from "#api/engine/testkit/scenario";
import type { BoardSpec } from "#api/engine/scenario/types";

const card = "EX14-068";

function prepare(board: BoardSpec, accept = true) {
  return setupScenario(
    { board, memory: 5, turnSeat: 0, turnCount: 4, isFirstPlayersFirstTurn: false },
    { autoAcceptOptional: accept, autoDeclineOptional: !accept, autoSelectCards: true, autoChooseOption: true },
  );
}

type Setup = ReturnType<typeof prepare>;
const fieldIds = (s: Setup) => s.state.players[0]!.battleArea.map(({ topCard }) => topCard.cardId);
const handIds = (s: Setup) => s.state.players[0]!.hand.map(({ cardId }) => cardId);
const trashIds = (s: Setup) => s.state.players[0]!.trash.map(({ cardId }) => cardId);

it("Yuma Kagura matches the printed identity", () => {
  expect(getCardDefinition(card)).toMatchObject({
    nameEn: "Yuma Kagura",
    nameJp: "神楽由麻",
    colors: ["Yellow", "Purple"],
    kinds: ["Tamer"],
    playCost: 4,
    types: ["Lust", "DATA SQUAD"],
    rarity: "R",
  });
});

it.each([
  { opponent: "an opposing Digimon", permanent: "BT1-020", memory: 6 },
  { opponent: "only an opposing Tamer", permanent: "BT1-085", memory: 5 },
])("Yuma leaves memory at $memory at the start of the main phase with $opponent", async ({ permanent, memory }) => {
  const s = prepare({ 0: { battleArea: [{ card, as: "yuma" }] }, 1: { battleArea: [permanent] } });
  await s.ready();
  await advance(s.engine).fire(EffectTiming.OnStartMainPhase, s.perm("yuma"));
  expect(s.state.memory).toBe(memory);
});

it("Yuma plays only a level 3 Lust Digimon from hand for free when played", async () => {
  const s = prepare({ 0: { battleArea: [{ card, as: "yuma" }], hand: ["EX14-044", "EX14-040", "EX14-021"] } });
  await s.ready();
  await advance(s.engine).fire(EffectTiming.OnPlay, s.perm("yuma"));
  expect(fieldIds(s)).toEqual([card, "EX14-021"]);
  expect(s.state.memory).toBe(5);
});

it("Yuma plays nothing from hand when the player refuses", async () => {
  const s = prepare({ 0: { battleArea: [{ card, as: "yuma" }], hand: ["EX14-021"] } }, false);
  await s.ready();
  await advance(s.engine).fire(EffectTiming.OnPlay, s.perm("yuma"));
  expect(fieldIds(s)).toEqual([card]);
  expect(handIds(s)).toEqual(["EX14-021"]);
});

it.each([
  { played: "EX14-052", matches: "a Lust Digimon", memory: 0 },
  { played: "BT3-091", matches: "a Lilithmon without the Lust trait", memory: -5 },
])("Yuma returns to the deck bottom to play $matches from the trash for 2 less", async ({ played, memory }) => {
  const s = prepare({
    0: { battleArea: [{ card, as: "yuma" }], trash: ["EX14-047", played], deck: ["BT1-009", "BT1-010"] },
  });
  await s.ready();
  await advance(s.engine).fire(EffectTiming.OnDeclaration, s.perm("yuma"));
  expect(fieldIds(s)).toEqual([played]);
  expect(trashIds(s)).toEqual(["EX14-047"]);
  expect(s.state.players[0]!.deck.at(-1)?.cardId).toBe(card);
  expect(s.state.memory).toBe(memory);
});

it("Yuma ignores the Lilithmon near-match without the Lust trait", async () => {
  const s = prepare({ 0: { battleArea: [{ card, as: "yuma" }], trash: ["EX7-061"] } });
  await s.ready();
  await advance(s.engine).fire(EffectTiming.OnDeclaration, s.perm("yuma"));
  expect(trashIds(s)).toContain("EX7-061");
});

it("Yuma stays in play when the player refuses the return cost", async () => {
  const s = prepare({ 0: { battleArea: [{ card, as: "yuma" }], trash: ["EX14-052"] } }, false);
  await s.ready();
  await advance(s.engine).fire(EffectTiming.OnDeclaration, s.perm("yuma"));
  expect(fieldIds(s)).toEqual([card]);
  expect(trashIds(s)).toEqual(["EX14-052"]);
  expect(s.state.memory).toBe(5);
});

it("Yuma plays herself from security for free", async () => {
  const s = prepare({ 0: { security: [{ card, as: "security", faceUp: true }], deck: ["BT1-010"] } });
  await s.ready();
  await advance(s.engine).fireForInstance(EffectTiming.Security, s.inst("security"));
  expect(fieldIds(s)).toEqual([card]);
  expect(s.state.memory).toBe(5);
});
