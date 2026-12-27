import type { ScenarioFixture } from "#api/engine/scenario/types";

const fixture: ScenarioFixture = {
  memory: 3,
  turnSeat: 0,
  turnCount: 4,
  isFirstPlayersFirstTurn: false,
  board: {
    0: {
      battleArea: [
        { card: "EX13-062", as: "craniamon" },
        { card: "ST15-14", as: "taiKamiya" },
      ],
      hand: [{ card: "BT27-100", as: "hjadningarWaltz" }],
      deck: Array<string>(8).fill("ST1-03"),
      eggDeck: ["BT1-001"],
      security: ["ST1-03", "ST1-03", "ST1-03"],
    },
    1: {
      battleArea: [
        { card: "BT1-024", as: "orderedAttacker" },
        { card: "ST1-03", as: "lowestPlayCost" },
      ],
      deck: Array<string>(8).fill("ST1-03"),
      eggDeck: ["BT1-001"],
      security: ["ST1-03", "ST1-03", "ST1-03"],
    },
  },
  presentation: { holdBotAfterTurn: 7, opponent: { endBreeding: true, fallbackMain: "end" } },
};

export default fixture;
