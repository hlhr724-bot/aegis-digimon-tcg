import { describe, expect, it } from "vitest";
import { settle, setupEngine } from "#api/engine/testkit/harness";
import "#api/cards/index";

describe("Sunflowmon's [Vegetation], [Plant] or [Fairy] in any of its traits", () => {
  it.each([
    ["Ancient Fairy", "BT16-082"],
    ["Ancient Fairy", "P-123"],
    ["Carnivorous Plant", "BT11-049"],
  ])("plays a Digimon with the %s trait from the hand (%s)", async (_trait, playedCardId) => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT1-067", as: "cost" },
            { card: "BT1-064", as: "base" },
          ],
          hand: [
            { card: "BT10-048", as: "sunflowmon" },
            { card: playedCardId, as: "played" },
          ],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.memory = 2;

    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: s.perm("base").permanentId,
        instanceId: s.inst("sunflowmon").instanceId,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("cost").isSuspended && s.state.pendingDecision === undefined);

    expect(s.state.players[0]!.battleArea.map((permanent) => permanent.topCard?.cardId)).toContain(playedCardId);
    expect(s.state.players[0]!.hand).toHaveLength(0);
  });
});
