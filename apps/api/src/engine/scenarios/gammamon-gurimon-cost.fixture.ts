import type { ScenarioFixture } from "#api/engine/scenario/types";

const fixture: ScenarioFixture = {
  name: "gammamon-gurimon-cost",
  memory: 3,
  turnSeat: 0,
  turnCount: 1,
  isFirstPlayersFirstTurn: false,
  board: {
    0: {
      breeding: { card: "BT21-002", as: "gurimon" },
      hand: [{ card: "EX12-007", as: "gammamon" }],
      deck: ["BT1-009", "BT1-010", "BT1-011"],
      security: 3,
    },
    1: { deck: ["BT1-009", "BT1-010"], security: 3 },
  },
};

export default fixture;
