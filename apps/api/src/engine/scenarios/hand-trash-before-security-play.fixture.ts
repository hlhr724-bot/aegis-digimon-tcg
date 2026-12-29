import type { ScenarioFixture } from "#api/engine/scenario/types";

const fixture = {
  name: "hand-trash-before-security-play",
  turnSeat: 0,
  turnCount: 6,
  memory: 3,
  isFirstPlayersFirstTurn: false,
  board: {
    0: {
      battleArea: [
        { card: "BT26-059", as: "plutomon" },
        { card: "BT26-079", as: "zombiePlutomon" },
        { card: "BT1-009", as: "attacker" },
      ],
      hand: ["BT1-009", "BT1-010", "BT1-011", "BT1-012", "BT1-013"],
      deck: ["BT1-009", "BT1-010", "BT1-011"],
      security: 3,
    },
    1: {
      hand: [{ card: "BT24-034", as: "aegiomon" }, "BT24-085"],
      deck: ["BT1-009", "BT1-010", "BT1-011"],
      security: ["BT26-097", "BT1-009", "BT1-009"],
    },
  },
} satisfies ScenarioFixture;

export default fixture;
