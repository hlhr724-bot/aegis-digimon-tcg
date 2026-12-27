import "#api/cards/index";
import { expect, it } from "vitest";
import fixture from "#api/engine/scenarios/turn-end-effects-resolve-by-turn-priority.fixture";
import { setupScenario } from "#api/engine/testkit/scenario";
import { settle } from "#api/engine/testkit/harness";
import { observe } from "#api/engine/testkit/observe";
import { advance } from "#api/engine/testkit/advance";

const PENDING_DELETION = "[Pending] At turn end, delete this Digimon.";

it("resolves the turn player's turn-end effects before the opponent orders their own turn-end deletions", async () => {
  const s = setupScenario(fixture, {
    autoAcceptOptional: true,
    autoSelectCards: true,
    autoChooseOption: true,
    preferTriggerKeys: ["Delete this Digimon"],
  });
  const loop = s.engine.startTurnLoop();
  await advance(s.engine).waitForMainPhase(0);
  const opponentDigimon = () =>
    s.state.players[1]!.battleArea.filter((permanent) => permanent.topCard.cardId === "BT23-025");

  try {
    for (const [index, attacker] of ["firstAttacker", "secondAttacker"].entries()) {
      expect(
        s.engine.applyIntent(0, {
          type: "attack",
          attackerPermanentId: s.perm(attacker).permanentId,
          target: { kind: "player" },
        }),
      ).toEqual({ ok: true });
      await settle(
        () =>
          opponentDigimon().length === index + 1 &&
          !observe(s.engine).isAttacking() &&
          s.state.pendingDecision === undefined,
      );
    }

    advance(s.engine).endMainPhaseIfOpen(0);
    await advance(s.engine).waitForMainPhase(1);

    const turnPlayerEffect = s.events.findIndex(
      (event) => event.kind === "effectTriggered" && event.sourceCardId === "BT8-081",
    );
    const opponentDeletion = s.events.findIndex(
      (event) => event.kind === "cardsMoved" && event.turnEndDeletion?.deletedCardId === "BT23-025",
    );
    expect(turnPlayerEffect).toBeGreaterThan(-1);
    expect(opponentDeletion).toBeGreaterThan(turnPlayerEffect);

    const deletionOrders = s.decisions.filter(
      ({ req }) => req.kind === "orderTriggers" && req.options?.triggerCardIds?.includes("BT23-025"),
    );
    expect(deletionOrders.map(({ seat, req }) => [seat, req.options?.triggerDescriptions])).toEqual([
      [1, [PENDING_DELETION, PENDING_DELETION]],
    ]);
    expect(opponentDigimon()).toHaveLength(0);
    expect(s.state.players[0]!.security).toHaveLength(2);
  } finally {
    s.engine.applyIntent(s.state.turnSeat, { type: "surrender" });
    await loop;
  }
});
