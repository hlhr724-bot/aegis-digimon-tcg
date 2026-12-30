import type { ScenarioFixture } from "#api/engine/scenario/types";

const fixture: ScenarioFixture = {
  name: "amaterasumon-before-deletion",
  memory: 3,
  turnSeat: 0,
  turnCount: 4,
  isFirstPlayersFirstTurn: false,
  board: {
    0: {
      breeding: { card: "EX12-063", as: "karakurumon", under: ["EX12-004", "EX12-020", "EX12-062"] },
      hand: [{ card: "EX12-047", as: "amaterasumon" }],
      deck: ["BT1-009", "BT1-010", "BT1-011", "BT1-012"],
      security: 5,
    },
    1: {
      battleArea: [
        { card: "BT16-082", as: "ukkomon", under: ["BT27-005"] },
        { card: "BT19-055", as: "monitamon" },
        { card: "EX13-074", as: "rie" },
      ],
      deck: ["BT16-082", "EX13-074", "LM-054", "BT1-009", "BT1-010", "BT1-011"],
      security: 5,
    },
  },
};

export default fixture;
