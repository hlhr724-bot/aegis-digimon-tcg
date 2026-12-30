import type { ScenarioFixture } from "#api/engine/scenario/types";

const fixture: ScenarioFixture = {
  name: "trash-touch-navigation",
  memory: 6,
  turnSeat: 0,
  turnCount: 2,
  isFirstPlayersFirstTurn: false,
  board: {
    0: {
      eggDeck: ["BT1-003"],
      hand: ["BT2-090"],
      trash: Array.from({ length: 18 }, (_, index) => ({ card: "BT2-069", as: `copy-${index}` })),
      deck: Array.from({ length: 16 }, () => "BT1-010"),
      security: 3,
    },
    1: { trash: Array<string>(18).fill("BT1-010"), deck: Array.from({ length: 16 }, () => "BT1-010"), security: 5 },
  },
};

export default fixture;
