import { describe, expect, it } from "vitest";
import type { ReplayPosition, ReplayPositionSeat } from "@aegis/shared/replays/practice/ReplayPosition";
import { buildReplayPracticeBattle } from "#api/replays/practice/buildReplayPracticeBattle";

const alternate = { card: "BT1-010", artId: "BT1-010_P1" };
const emptySeat: ReplayPositionSeat = {
  name: "Rival",
  hand: [],
  deck: ["BT1-011"],
  eggDeck: [],
  security: [],
  trash: [],
  delayZone: [],
  battleArea: [],
  breeding: null,
};

function battleWith(seat: Partial<ReplayPositionSeat>) {
  const position: ReplayPosition = {
    turnSeat: 0,
    turnCount: 4,
    firstPlayersFirstTurn: false,
    memory: 3,
    seats: [{ ...emptySeat, name: "Tamer", ...seat }, emptySeat],
  };
  return buildReplayPracticeBattle(position)?.fixture.board[0];
}

describe("buildReplayPracticeBattle", () => {
  it("keeps the art, side and order of every card", () => {
    const battle = battleWith({
      hand: [alternate],
      deck: ["BT1-012", alternate, "BT1-011"],
      security: ["BT1-013", { card: "BT1-012", faceUp: true }],
      battleArea: [
        { card: alternate, under: [alternate, { card: "BT1-009", faceUp: false }], linked: [], suspended: true },
      ],
    });

    expect(battle).toMatchObject({
      hand: [alternate],
      deck: ["BT1-012", alternate, "BT1-011"],
      security: ["BT1-013", { card: "BT1-012", faceUp: true }],
      battleArea: [
        { card: "BT1-010", top: alternate, under: [alternate, { card: "BT1-009", faceUp: false }], suspended: true },
      ],
    });
  });

  it("replaces the art of another card with the default art", () => {
    expect(battleWith({ hand: [{ card: "BT1-011", artId: "BT1-010_P1" }] })?.hand).toEqual([
      { card: "BT1-011", artId: "BT1-011" },
    ]);
  });

  it("drops card fields that the position contract does not define", () => {
    const card = { card: "BT1-010", ownerSeat: 1, as: "target" };
    expect(battleWith({ hand: [card] })?.hand).toEqual([{ card: "BT1-010" }]);
  });

  it("refuses an unknown card", () => {
    expect(battleWith({ hand: [{ card: "NOPE-001" }] })).toBeUndefined();
  });
});
