import { afterEach, expect, it } from "vitest";
import { SeededRandom } from "#api/engine/random/SeededRandom";
import { snapshotGameEngine } from "#api/engine/snapshot/snapshotGameEngine";
import { restoreGameEngine } from "#api/engine/snapshot/restoreGameEngine";
import { getEngineCodeFingerprint } from "#api/engine/snapshot/getEngineCodeFingerprint";
import { advance } from "#api/engine/testkit/advance";
import { buildCustomPayload } from "#api/engine/testkit/buildCustomPayload";
import { setupEngine, settleAcrossTimers } from "#api/engine/testkit/harness";
import { loadCustomPayload } from "#api/engine/testkit/loadCustomPayload";
import "#api/cards/index";

const payload = buildCustomPayload({
  cards: [
    {
      effects: [
        { trigger: "OnPlay", actions: [{ kind: "Draw", controller: "mine", amount: 1 }] },
        {
          trigger: "YourTurn",
          actions: [
            {
              kind: "Aura",
              target: { filter: { isSelfRef: true }, count: 1, isSelf: true },
              effect: { kind: "modifyDP", amount: 1000 },
              while: { kind: "true" },
            },
          ],
        },
      ],
    },
  ],
});
const cardId = payload.cards[0]!.definition.cardId;
let release: (() => void) | undefined;

afterEach(() => release?.());

it("keeps the engine code fingerprint while a build loads and unloads", () => {
  const baseline = getEngineCodeFingerprint();
  ({ release } = loadCustomPayload(payload));
  expect(getEngineCodeFingerprint()).toBe(baseline);
  release();
  expect(getEngineCodeFingerprint()).toBe(baseline);
});

it("restores a custom match snapshot while its build is loaded", async () => {
  ({ release } = loadCustomPayload(payload));
  const setup = setupEngine(
    {
      0: {
        battleArea: [{ card: cardId, as: "board" }],
        hand: [{ card: cardId, as: "custom" }],
        deck: ["BT1-009", "BT1-010", "BT1-011"],
      },
    },
    { customMatch: { builds: [payload] } },
  );
  setup.engine.randomStreams = [new SeededRandom({ seed: 41 }), new SeededRandom({ seed: 42 })];
  setup.state.isFirstPlayersFirstTurn = true;
  void setup.engine.turnMachine.runTurn();
  await advance(setup.engine).waitForMainPhase(0);
  expect(setup.perm("board").currentDP).toBe(4000);
  const snapshot = JSON.parse(JSON.stringify(snapshotGameEngine({ engine: setup.engine })));
  const { engine, ready } = restoreGameEngine({
    snapshot,
    hooks: { seed: 1, emit: () => {}, requestDecision: () => {}, customMatch: { builds: [payload] } },
  });
  await ready;
  expect(engine.state.toJSON()).toEqual(setup.state.toJSON());
  const intent = { type: "playCard" as const, instanceId: setup.inst("custom").instanceId };
  expect(setup.engine.applyIntent(0, intent)).toEqual({ ok: true });
  expect(engine.applyIntent(0, intent)).toEqual({ ok: true });
  await settleAcrossTimers(
    () => engine.state.players[0]!.battleArea.length === 2 && setup.state.players[0]!.hand.length === 1,
  );
  expect(engine.state.toJSON()).toEqual(setup.state.toJSON());
  expect(engine.customMatch?.builds).toEqual([{ setId: payload.setId, build: payload.build }]);
});
