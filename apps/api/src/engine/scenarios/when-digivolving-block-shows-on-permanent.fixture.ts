import type { ScenarioFixture } from "#api/engine/scenario/types";

const fixture: ScenarioFixture = {
  name: "when-digivolving-block-shows-on-permanent",
  board: {
    0: {
      hand: [{ card: "ST22-04", as: "taomon" }],
      deck: Array(12).fill("BT1-009"),
      security: 3,
    },
    1: {
      battleArea: [
        { card: "EX14-051", as: "chaosMode", under: [{ card: "EX14-020", as: "lucemon" }] },
        { card: "EX14-071", as: "tsukasa" },
      ],
      trash: [{ card: "EX14-062", as: "satanMode" }],
      deck: Array(12).fill("BT1-009"),
      security: 3,
    },
  },
  memory: 7,
  turnSeat: 0,
  turnCount: 4,
  isFirstPlayersFirstTurn: false,
};

export default fixture;
