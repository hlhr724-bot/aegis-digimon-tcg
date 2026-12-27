import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { DecisionResponse } from "@aegis/shared";
import { runReplay, type ReplayRun } from "#api/replays/inputs/run";
import type { ReplayRecord } from "#api/replays/inputs/types";

const record = JSON.parse(
  readFileSync(new URL("./fragment-trashed-hurricanes-each-gain-memory.replay.json", import.meta.url), "utf8"),
) as ReplayRecord;

const fragmentChoiceInput = 59;
const gundramonPermanentId = "perm-1";
const fragmentTrashedInstanceIds = [
  "hidden-s0-2b3b81711142a462d0b57eff",
  "s0-fac0f5e07387d68daad5f08988048a14456e14ea6db26d841d8b56ef8204b176",
  "s0-a431673143b8c84f91aee306bca067ad31c148af61dea01bab4f7914fa756dc3",
];

async function respond(run: ReplayRun, response: DecisionResponse) {
  const pending = run.state.pendingDecision!;
  await run.applyIntent(pending.seat, { type: "respondDecision", decisionId: pending.decisionId, response });
}

describe("Fragment trashing two Hurricane Screw Shots", () => {
  it("replays the recorded match up to the Fragment choice", async () => {
    const { divergences } = await runReplay(record, { untilInput: fragmentChoiceInput });

    expect(divergences).toEqual([]);
  });

  it("gains 1 memory for each trashed Hurricane Screw Shot", async () => {
    const run = await runReplay(record, { untilInput: fragmentChoiceInput });
    expect(run.state.turnSeat).toBe(1);
    expect(run.state.memory).toBe(-1);

    await respond(run, { kind: "selectCards", instanceIds: fragmentTrashedInstanceIds });

    expect(run.state.pendingDecision).toMatchObject({ seat: 0, kind: "orderTriggers" });
    expect(JSON.parse(run.state.pendingDecision!.payloadJson)).toMatchObject({
      triggerCardIds: ["EX7-071", "EX7-071"],
    });

    await respond(run, { kind: "orderTriggers", order: [], orderIndexes: [0, 1] });

    expect(run.state.turnSeat).toBe(0);
    expect(run.state.memory).toBe(3);
    expect(run.state.players[0]!.battleArea.map(({ permanentId }) => permanentId)).toContain(gundramonPermanentId);
    expect(run.state.players[0]!.trash.map(({ instanceId }) => instanceId)).toEqual(
      expect.arrayContaining(fragmentTrashedInstanceIds),
    );
  });
});
