import type { ScenarioFixture } from "#api/engine/scenario/types";

const fixture: ScenarioFixture = {
  name: "blocker-dna-protection",
  memory: 3,
  turnSeat: 0,
  turnCount: 4,
  isFirstPlayersFirstTurn: false,
  board: {
    0: {
      battleArea: [
        { card: "BT3-075", as: "knight", under: ["BT2-060"] },
        { card: "EX14-035", as: "mount", under: ["BT2-058"] },
      ],
      hand: [{ card: "EX14-036", as: "combined" }],
      deck: ["BT2-056", "BT2-061", "BT2-055", "BT2-060"],
      security: 3,
    },
    1: {
      battleArea: [{ card: "BT1-014", as: "attacker" }, "BT1-025"],
      deck: ["BT1-010", "BT1-011", "BT1-012"],
      security: ["BT1-009", "BT1-010", "BT1-011"],
    },
  },
  presentation: {
    opponent: { main: [{ kind: "attack" }], fallbackMain: "end" },
    holdBotAfterTurn: 7,
  },
};

export default fixture;
