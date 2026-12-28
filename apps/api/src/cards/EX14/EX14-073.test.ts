import { expect, it } from "vitest";
import { getCardDefinition } from "@aegis/shared/cards/registry";
import { EffectTiming } from "@aegis/shared/schema/enums";
import "#api/cards/index";
import { advance } from "#api/engine/testkit/advance";
import { settle, setupEngine, type SetupEngineOptions } from "#api/engine/testkit/harness";
import type { BoardSpec } from "#api/engine/scenario/types";

const card = "EX14-073";
const creepymon = "EX14-053";
const digimonOption = "Digivolve 1 of your Digimon into a card in the trash with the cost reduced by 1";
const tamerOption = "Digivolve this Tamer into [Creepymon] in the trash for a cost of 4";
const accepting = { autoAcceptOptional: true, autoSelectCards: true, autoChooseOption: true };

function prepare(board: BoardSpec, options: SetupEngineOptions = accepting, turnSeat: 0 | 1 = 0) {
  const s = setupEngine(board, options);
  s.state.memory = 5;
  s.state.turnSeat = turnSeat;
  return s;
}

type Setup = ReturnType<typeof prepare>;
const fieldIds = (s: Setup) => s.state.players[0]!.battleArea.map(({ topCard }) => topCard.cardId);
const fillers = (count: number) => Array<string>(count).fill("BT1-009");

function deckTrashBoard(trash: string[], opponentTrash: number): BoardSpec {
  return {
    0: {
      battleArea: [
        { card, as: "masaki" },
        { card: "EX14-042", as: "attacker", under: ["EX14-040"] },
      ],
      trash,
      deck: fillers(8),
    },
    1: {
      battleArea: ["BT1-020"],
      trash: fillers(opponentTrash),
      deck: fillers(8),
      security: fillers(3),
    },
  };
}

async function attackAndTrashOneFromBothDecks(s: Setup, seat: 0 | 1 = 0) {
  await s.ready();
  const attacker = s.perm("attacker");
  expect(
    s.engine.applyIntent(seat, {
      type: "attack",
      attackerPermanentId: attacker.permanentId,
      target: { kind: "player" },
    }),
  ).toEqual({ ok: true });
  await settle(() => attacker.isSuspended && !s.state.pendingDecision);
}

function offeredChoices(s: Setup) {
  return s.decisions.filter(({ req }) => req.kind === "chooseOption").map(({ req }) => req.options?.choices);
}

it("Masaki Nitta matches the printed identity", () => {
  expect(getCardDefinition(card)).toMatchObject({
    nameEn: "Masaki Nitta",
    nameJp: "新田正貴",
    colors: ["Purple"],
    kinds: ["Tamer"],
    playCost: 3,
    types: ["Wrath", "DATA SQUAD"],
    rarity: "U",
  });
});

it.each([
  { opponent: "an opposing Digimon", permanent: "BT1-020", memory: 6 },
  { opponent: "only an opposing Tamer", permanent: "BT1-085", memory: 5 },
])("Masaki leaves memory at $memory at the start of the main phase with $opponent", async ({ permanent, memory }) => {
  const s = prepare({ 0: { battleArea: [{ card, as: "masaki" }] }, 1: { battleArea: [permanent] } });
  await s.ready();
  await advance(s.engine).fire(EffectTiming.OnStartMainPhase, s.perm("masaki"));
  expect(s.state.memory).toBe(memory);
});

it.each([
  { into: "EX14-047", matches: "a Wrath trait Digimon", memory: 3 },
  { into: "EX10-009", matches: "a Creepymon text Digimon without the Wrath trait", memory: 2, base: "EX14-047" },
])("Masaki digivolves a Digimon from the trash into $matches for 1 less", async ({ into, memory, base }) => {
  const board = deckTrashBoard(["BT1-080", into], 0);
  board[0]!.battleArea![1] = { card: base ?? "EX14-042", as: "attacker", under: ["EX14-040"] };
  const s = prepare(board);
  await attackAndTrashOneFromBothDecks(s);
  expect(s.perm("attacker").topCard.cardId).toBe(into);
  expect(fieldIds(s)).toContain(card);
  expect(s.state.memory).toBe(memory);
});

it("Masaki offers only the Digimon digivolution while the opponent has 19 cards in the trash", async () => {
  const s = prepare(deckTrashBoard([creepymon, "EX14-047"], 18), { ...accepting, preferOptionIndex: 1 });
  await attackAndTrashOneFromBothDecks(s);
  expect(offeredChoices(s)).toEqual([]);
  expect(s.perm("masaki").topCard.cardId).toBe(card);
  expect(s.perm("attacker").topCard.cardId).toBe("EX14-047");
});

it("Masaki digivolves into Creepymon for 4 once the opponent has 20 cards in the trash", async () => {
  const s = prepare(deckTrashBoard([creepymon, "EX14-047"], 19), { ...accepting, preferOptionIndex: 1 });
  await attackAndTrashOneFromBothDecks(s);
  expect(offeredChoices(s)).toEqual([[digimonOption, tamerOption, "Don't use"]]);
  const masaki = s.perm("masaki");
  expect(masaki.topCard.cardId).toBe(creepymon);
  expect(masaki.stack.map(({ cardId }) => cardId)).toEqual([card]);
  expect(s.perm("attacker").topCard.cardId).toBe("EX14-042");
  expect(s.state.players[1]!.battleArea).toHaveLength(0);
  expect(s.state.memory).toBe(1);
});

it("Masaki still lets the player digivolve a Digimon at 20 cards", async () => {
  const s = prepare(deckTrashBoard([creepymon, "EX14-047"], 19), { ...accepting, preferOptionIndex: 0 });
  await attackAndTrashOneFromBothDecks(s);
  expect(s.perm("masaki").topCard.cardId).toBe(card);
  expect(s.perm("attacker").topCard.cardId).toBe("EX14-047");
  expect(s.state.memory).toBe(3);
});

it("Masaki cannot digivolve into Creepymon (X Antibody)", async () => {
  const s = prepare(deckTrashBoard(["BT24-078"], 19), { ...accepting, preferOptionIndex: 1 });
  await attackAndTrashOneFromBothDecks(s);
  expect(s.perm("masaki").topCard.cardId).toBe(card);
  expect(s.state.memory).toBe(5);
});

it("Masaki digivolves nothing when the player refuses", async () => {
  const s = prepare(deckTrashBoard([creepymon, "EX14-047"], 19), { autoDeclineOptional: true });
  await attackAndTrashOneFromBothDecks(s);
  expect(fieldIds(s)).toEqual([card, "EX14-042"]);
  expect(s.state.memory).toBe(5);
});

it("Masaki triggers only once per turn", async () => {
  const board = deckTrashBoard(["EX14-047", "EX14-047"], 0);
  board[0]!.battleArea!.push({ card: "EX14-042", as: "second", under: ["EX14-040"] });
  const s = prepare(board);
  await attackAndTrashOneFromBothDecks(s);
  const second = s.perm("second");
  expect(
    s.engine.applyIntent(0, {
      type: "attack",
      attackerPermanentId: second.permanentId,
      target: { kind: "player" },
    }),
  ).toEqual({ ok: true });
  await settle(() => second.isSuspended && !s.state.pendingDecision);
  expect(fieldIds(s).filter((cardId) => cardId === "EX14-047")).toHaveLength(1);
  expect(s.state.memory).toBe(3);
});

it("Masaki ignores cards trashed only from your own deck", async () => {
  const board = deckTrashBoard(["EX14-047"], 0);
  board[0]!.battleArea!.push({ card: "BT8-111", as: "ownDeckTrasher" });
  const s = prepare(board);
  await s.ready();
  await advance(s.engine).fire(EffectTiming.WhenDigivolving, s.perm("ownDeckTrasher"));
  await settle(() => !s.state.pendingDecision);
  expect(s.state.players[0]!.deck).toHaveLength(6);
  expect(s.perm("attacker").topCard.cardId).toBe("EX14-042");
});

it("Masaki ignores the opponent's deck being trashed on the opponent's turn", async () => {
  const s = prepare(
    {
      0: {
        battleArea: [
          { card, as: "masaki" },
          { card: "EX14-042", as: "ally" },
        ],
        trash: ["EX14-047"],
        deck: fillers(8),
        security: fillers(3),
      },
      1: { battleArea: [{ card: "EX14-042", as: "attacker", under: ["EX14-040"] }], deck: fillers(8) },
    },
    accepting,
    1,
  );
  await attackAndTrashOneFromBothDecks(s, 1);
  expect(s.state.players[1]!.deck).toHaveLength(7);
  expect(s.perm("ally").topCard.cardId).toBe("EX14-042");
});

it("Masaki plays himself from security for free", async () => {
  const s = prepare({ 0: { security: [{ card, as: "security", faceUp: true }], deck: ["BT1-010"] } });
  await s.ready();
  await advance(s.engine).fireForInstance(EffectTiming.Security, s.inst("security"));
  expect(fieldIds(s)).toEqual([card]);
  expect(s.state.memory).toBe(5);
});
