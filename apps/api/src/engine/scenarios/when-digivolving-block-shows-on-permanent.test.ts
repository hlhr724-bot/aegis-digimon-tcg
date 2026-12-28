import "#api/cards/index";
import { expect, it } from "vitest";
import { Phase } from "@aegis/shared/schema/enums";
import fixture from "#api/engine/scenarios/when-digivolving-block-shows-on-permanent.fixture";
import { setupScenario } from "#api/engine/testkit/scenario";
import { settle } from "#api/engine/testkit/harness";
import { advance } from "#api/engine/testkit/advance";
import { observe } from "#api/engine/testkit/observe";

it("publishes a [When Digivolving] block through a digivolution until it expires", async () => {
  const s = setupScenario(fixture, { autoAcceptOptional: true, autoSelectCards: true });
  await s.ready();
  s.state.phase = Phase.Main;
  const blocked = s.perm("chaosMode");
  expect(blocked.cannotActivateWhenDigivolving).toBe(false);

  expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("taomon").instanceId })).toEqual({ ok: true });
  await settle(
    () => observe(s.engine).timingEffectDisabled(blocked, "whenDigivolving") && s.state.pendingDecision === undefined,
  );
  expect(blocked.cannotActivateWhenDigivolving).toBe(true);
  expect(s.perm("taomon").cannotActivateWhenDigivolving).toBe(false);

  s.state.turnSeat = 1;
  s.state.memory = 8;
  const turn = s.engine.runOneTurn();
  await advance(s.engine).waitForMainPhase(1);
  expect(
    s.engine.applyIntent(1, {
      type: "attack",
      attackerPermanentId: blocked.permanentId,
      target: { kind: "player" },
    }),
  ).toEqual({ ok: true });
  await settle(() => blocked.topCard.instanceId === s.inst("satanMode").instanceId && !observe(s.engine).isAttacking());
  expect(blocked.cannotActivateWhenDigivolving).toBe(true);
  expect(blocked.stack.map(({ instanceId }) => instanceId)).toContain(s.inst("lucemon").instanceId);

  advance(s.engine).endMainPhaseIfOpen(1);
  await turn;
  expect(blocked.cannotActivateWhenDigivolving).toBe(false);
});
