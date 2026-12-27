import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { runReplay, type ReplayRecord } from "../../replays/inputs/index.js";

const fixture = new URL("./derived-when-digivolving-before-pending-barrier-trigger.replay.json", import.meta.url);
const record = JSON.parse(readFileSync(fixture, "utf8")) as ReplayRecord;

describe("derived When Digivolving after a battle Barrier security cost", () => {
  it("resolves Jupitermon's When Digivolving before the opponent's pending security-removal trigger", async () => {
    const triggered: string[] = [];
    const { divergences } = await runReplay(record, {
      untilInput: 85,
      onBatch: (_state, events) => {
        for (const event of events) {
          if (event.kind === "effectTriggered") triggered.push(`${event.seat}:${event.sourceCardId}`);
        }
      },
    });

    expect(divergences.filter((divergence) => divergence.index < 84)).toEqual([]);
    const tsunomon = triggered.lastIndexOf("0:BT24-003");
    const afterTsunomon = triggered.slice(tsunomon + 1);
    expect(tsunomon).toBeGreaterThan(-1);
    expect(afterTsunomon.slice(0, 2)).toEqual(["0:BT24-101", "1:BT27-015"]);
  });
});
