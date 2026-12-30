import type { ScenarioFixture } from "#api/engine/scenario/types";

const fixture: ScenarioFixture = {
  name: "execute-battle-arrival-order",
  memory: 3,
  turnSeat: 0,
  turnCount: 6,
  isFirstPlayersFirstTurn: false,
  board: {
    0: {
      battleArea: [
        { card: "EX12-063", as: "attacker", under: ["EX12-004", "EX12-061", "EX12-062"] },
        { card: "EX12-070", as: "firstArrival" },
        { card: "EX12-070", as: "secondArrival" },
      ],
      hand: [
        { card: "BT1-009", as: "firstDiscard" },
        { card: "BT1-010", as: "secondDiscard" },
        { card: "EX12-065", as: "kaguyamon" },
        { card: "EX12-047", as: "amaterasumon" },
      ],
      deck: Array<string>(12).fill("BT1-009"),
      security: 3,
    },
    1: {
      battleArea: [{ card: "BT24-101", as: "defender", suspended: true }],
      deck: Array<string>(8).fill("BT1-009"),
      security: 0,
    },
  },
};

export default fixture;
