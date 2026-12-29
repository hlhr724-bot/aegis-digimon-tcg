import type { ScenarioFixture } from "#api/engine/scenario/types";

const fixture: ScenarioFixture = {
  name: "blocker-text-digivolution",
  memory: 5,
  turnSeat: 0,
  turnCount: 4,
  isFirstPlayersFirstTurn: false,
  board: {
    0: {
      battleArea: [{ card: "BT2-058", as: "base", under: ["BT2-055"] }],
      hand: [{ card: "EX14-035", as: "enbarrmon" }],
      deck: ["BT2-056", "BT2-060", "BT2-061"],
      security: 3,
    },
    1: {
      battleArea: ["BT1-014", "BT1-020"],
      deck: ["BT1-010", "BT1-011"],
      security: 3,
    },
  },
};

export default fixture;
