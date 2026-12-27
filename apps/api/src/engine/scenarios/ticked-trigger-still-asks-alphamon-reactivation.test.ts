import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { DecisionResponse } from "@aegis/shared";
import { runReplay, type ReplayRun } from "#api/replays/inputs/run";
import type { ReplayRecord } from "#api/replays/inputs/types";

const record = JSON.parse(
  readFileSync(new URL("./ticked-trigger-still-asks-alphamon-reactivation.replay.json", import.meta.url), "utf8"),
) as ReplayRecord;

const triggerOrderInput = 75;

async function respond(run: ReplayRun, response: DecisionResponse) {
  const pending = run.state.pendingDecision!;
  expect(
    await run.applyIntent(pending.seat, { type: "respondDecision", decisionId: pending.decisionId, response }),
  ).toEqual({ ok: true });
}

describe("Alphamon accepted from the trigger list", () => {
  it("replays the recorded match up to its trigger order", async () => {
    const { divergences } = await runReplay(record, { untilInput: triggerOrderInput });

    expect(divergences).toEqual([]);
  });

  it("still asks before reactivating its When Digivolving effect and gains no memory when declined", async () => {
    const run = await runReplay(record, { untilInput: triggerOrderInput });
    try {
      await respond(run, {
        kind: "orderTriggers",
        order: [],
        orderIndexes: [1, 0],
        optionalAnswersByIndex: [null, true],
      });
      await respond(run, { kind: "chooseTargets", instanceIds: ["perm-10"] });
      await respond(run, { kind: "selectCards", instanceIds: ["player"] });
      const memoryBefore = run.state.memory;

      expect(run.state.pendingDecision).toMatchObject({ seat: 0, kind: "optional" });
      expect(JSON.parse(run.state.pendingDecision!.payloadJson).effectTextPart).toMatch(/^Then, you may activate/);

      await respond(run, { kind: "optional", accept: false });

      expect(run.state.memory).toBe(memoryBefore);
    } finally {
      run.engine.applyIntent(0, { type: "surrender" });
    }
  });
});
