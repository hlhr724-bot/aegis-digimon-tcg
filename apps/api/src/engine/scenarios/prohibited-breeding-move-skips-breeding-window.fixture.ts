import type { ScenarioFixture } from "#api/engine/scenario/types";

type Params = { raisedCardId?: string };

export function prohibitedBreedingMoveSkipsBreedingWindow({ raisedCardId = "BT1-013" }: Params = {}): ScenarioFixture {
  return {
    memory: 5,
    turnSeat: 0,
    turnCount: 0,
    isFirstPlayersFirstTurn: false,
    board: {
      0: {
        battleArea: [{ card: "BT1-024", as: "metalTyrannomon" }],
        hand: [{ card: "EX7-014", as: "volcanicdramon" }],
        deck: Array<string>(6).fill("BT1-009"),
        security: 3,
      },
      1: {
        breeding: { card: raisedCardId, as: "raisedDigimon", under: ["BT1-001"] },
        deck: Array<string>(6).fill("BT1-009"),
        security: 3,
      },
    },
  };
}

export default prohibitedBreedingMoveSkipsBreedingWindow();
