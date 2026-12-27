import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { runReplay } from "#api/replays/inputs/run";
import type { ReplayRecord } from "#api/replays/inputs/types";

const record = JSON.parse(
  readFileSync(new URL("./relinked-card-when-linking-triggers-again.replay.json", import.meta.url), "utf8"),
) as ReplayRecord;

describe("relinked card [When Linking] triggers again", () => {
  it("replays the match up to the God Grade Unleashed link choice as recorded", async () => {
    const { divergences, state } = await runReplay(record, { untilInput: 53 });

    expect(divergences).toEqual([]);
    expect(state.pendingDecision).toMatchObject({ seat: 1, kind: "selectCards", promptText: "God Grade Unleashed" });
  });

  it("offers Weatherdramon's battle again after it is linked from the trash to the same Digimon", async () => {
    const replay = await runReplay(record, { untilInput: 53 });
    const { state } = replay;
    const decision = state.pendingDecision!;
    const weatherdramon = state.players[1]!.trash.find((card) => card.cardId === "BT26-037")!;

    expect(
      await replay.applyIntent(1, {
        type: "respondDecision",
        decisionId: decision.decisionId,
        response: { kind: "selectCards", instanceIds: [weatherdramon.instanceId] },
      }),
    ).toEqual({ ok: true });

    expect(state.pendingDecision).toMatchObject({ seat: 1, kind: "optional", promptText: "Battle" });
    expect(JSON.parse(state.pendingDecision!.payloadJson).effectKey).toContain("BT26-037");
  });
});
