import type { ScenarioFixture } from "#api/engine/scenario/types";

const fixture: ScenarioFixture = {
  name: "variable-digi-burst",
  memory: 6,
  turnSeat: 0,
  turnCount: 2,
  isFirstPlayersFirstTurn: false,
  board: {
    0: {
      deck: Array<string>(10).fill("BT1-010"),
      security: 3,
      hand: [{ card: "BT7-040", as: "evolving" }],
      battleArea: [
        {
          card: "BT7-039",
          as: "rasenmon",
          under: ["BT7-003", { card: "BT7-031", as: "herissmon" }, { card: "BT7-034", as: "filmon" }],
        },
      ],
    },
    1: {
      deck: Array<string>(10).fill("BT1-010"),
      security: 5,
      battleArea: [{ card: "BT7-040", as: "target" }],
    },
  },
};

export default fixture;
