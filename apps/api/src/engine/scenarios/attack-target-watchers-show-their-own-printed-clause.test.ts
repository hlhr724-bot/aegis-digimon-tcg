import { Phase } from "@aegis/shared";
import { expect, it } from "vitest";
import "#api/cards/index";
import { attackTargetWatchersShowTheirOwnPrintedClause } from "#api/engine/scenarios/attack-target-watchers-show-their-own-printed-clause.fixture";
import { advance } from "#api/engine/testkit/advance";
import { settle } from "#api/engine/testkit/harness";
import { setupScenario } from "#api/engine/testkit/scenario";

const ACTIVATE_OPTION_CLAUSE =
  "[All Turns] [Once Per Turn] When attack targets change or effects trash cards from under your Tamers, you may activate 1 [Main] effect on this card's Option side.";

it("orders attack target watchers by their own printed clause and marks them optional", async () => {
  const s = setupScenario(attackTargetWatchersShowTheirOwnPrintedClause(), {
    autoAcceptOptional: true,
    autoSelectCards: true,
    autoChooseOption: true,
    autoOrderTriggers: false,
  });
  const loop = s.engine.startTurnLoop();
  try {
    await settle(() => s.state.phase === Phase.Breeding);
    expect(s.engine.applyIntent(0, { type: "endPhase" })).toEqual({ ok: true });
    await advance(s.engine).waitForMainPhase(0);
    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("attackingArtiomon").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.pendingDecision?.kind === "orderTriggers");

    expect(s.decisions.findLast(({ req }) => req.kind === "orderTriggers")?.req.options).toMatchObject({
      triggerCardIds: ["BT27-067", "BT27-067"],
      triggerDescriptions: [ACTIVATE_OPTION_CLAUSE, ACTIVATE_OPTION_CLAUSE],
      triggerIsOptional: [true, true],
    });
  } finally {
    if (!s.state.gameOver) s.engine.applyIntent(0, { type: "surrender" });
    await loop;
  }
});
