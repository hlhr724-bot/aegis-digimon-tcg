import { expect, it } from "vitest";
import { getCardDefinition } from "@aegis/shared/cards/registry";
import { formatCustomBuildReference } from "@aegis/shared/customCards/formatCustomBuildReference";
import { formatCustomBuildReferences } from "@aegis/shared/customCards/formatCustomBuildReferences";
import { loadedCustomBuilds } from "#api/engine/customCards/loadedCustomBuilds";
import { buildCustomPayload } from "#api/engine/testkit/buildCustomPayload";
import { loadCustomPayload } from "#api/engine/testkit/loadCustomPayload";
import { exportPlayerReplay } from "#api/replays/inputs/export";
import { runReplay } from "#api/replays/inputs/run";
import { REPLAY_FORMAT, type ReplayRecord } from "#api/replays/inputs/types";

const payload = buildCustomPayload({ cards: [{}] });
const cardId = payload.cards[0]!.definition.cardId;
const missing = { setId: payload.setId, build: payload.build + 1 };

function createRecord(changes: Partial<ReplayRecord> = {}): ReplayRecord {
  const deck = { mainDeck: [], eggDeck: [] };
  return {
    format: REPLAY_FORMAT,
    matchId: "match",
    seed: 1,
    rules: {
      deckFormat: "standard",
      unlimited: false,
      betaBattle: false,
      customBuild: formatCustomBuildReference(payload),
    },
    seats: [{ deck }, { deck }],
    inputs: [],
    ...changes,
  };
}

it("keeps carried builds loaded until the caller releases the run", async () => {
  const run = await runReplay(createRecord({ customBuilds: [payload] }));
  expect(getCardDefinition(cardId)).toBeDefined();
  run.releaseCustomBuilds();
  expect(getCardDefinition(cardId)).toBeUndefined();
});

it("names a build that the replay does not carry and releases the others", async () => {
  const record = createRecord({ customBuilds: [payload] });
  record.rules.customBuild = formatCustomBuildReferences([payload, missing]);
  await expect(runReplay(record)).rejects.toThrow(
    new RegExp(`custom build ${formatCustomBuildReference(missing)}, which the replay does not carry.*DATABASE_URL`),
  );
  expect(loadedCustomBuilds.size).toBe(0);
});

it("releases carried builds when a carried build cannot be loaded", async () => {
  const record = createRecord({ customBuilds: [payload, { ...payload, ...missing }] });
  record.rules.customBuild = formatCustomBuildReferences([payload, missing]);
  await expect(runReplay(record)).rejects.toThrow("cannot be loaded");
  expect(loadedCustomBuilds.size).toBe(0);
});

it("releases carried builds when the replay or the export fails", async () => {
  const record = createRecord({ customBuilds: [payload] });
  await expect(
    runReplay(
      { ...record, inputs: [{ kind: "clearReady", seat: 0, stateVersion: 0 }] },
      {
        beforeInput: () => {
          throw new Error("stop");
        },
      },
    ),
  ).rejects.toThrow("stop");
  expect(loadedCustomBuilds.size).toBe(0);
  await expect(exportPlayerReplay(record)).rejects.toThrow("never started a match");
  expect(loadedCustomBuilds.size).toBe(0);
});

it("uses a build that a room already holds without releasing it", async () => {
  const { release } = loadCustomPayload(payload);
  const run = await runReplay(createRecord());
  run.releaseCustomBuilds();
  expect(getCardDefinition(cardId)).toBeDefined();
  release();
  expect(loadedCustomBuilds.size).toBe(0);
});
