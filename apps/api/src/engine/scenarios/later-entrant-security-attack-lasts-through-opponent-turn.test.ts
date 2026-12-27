import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { runReplay } from "#api/replays/inputs/run";
import type { ReplayRecord } from "#api/replays/inputs/types";

const record = JSON.parse(
  readFileSync(
    new URL("./later-entrant-security-attack-lasts-through-opponent-turn.replay.json", import.meta.url),
    "utf8",
  ),
) as ReplayRecord;

const opponentTurnStartInput = 157;

describe("Kazuchimon Security Attack -1 on a later entrant", () => {
  it("reaches a Digimon the opponent plays from security and lasts through the opponent's next turn", async () => {
    const run = await runReplay(record, { untilInput: opponentTurnStartInput });
    try {
      expect(run.divergences).toEqual([]);
      expect(run.state.turnSeat).toBe(0);
      const ravemon = run.state.players[0]!.battleArea.find(({ permanentId }) => permanentId === "perm-21");
      expect(ravemon?.topCard.cardId).toBe("BT26-082");
      expect(ravemon?.securityAttack).toBe(0);
    } finally {
      run.engine.applyIntent(0, { type: "surrender" });
    }
  });
});
