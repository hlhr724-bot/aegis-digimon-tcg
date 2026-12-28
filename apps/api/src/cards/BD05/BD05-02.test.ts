import { getCardDefinition } from "@aegis/shared/cards/registry";
import { describe, expect, it } from "vitest";
import { runtimeCompiledCard } from "#api/engine/effects/interpreter";
import { settle, setupEngine } from "#api/engine/testkit/harness";
import { observe } from "#api/engine/testkit/observe";
import "#api/cards/index";

const cardId = "BD05-02";
const redLevel3 = "BT1-009";
const blitzHost = "BT6-014";
const otherHost = "BT1-020";

describe("BD05-02 Shoutmon (King Version)", () => {
  it("matches the printed card", () => {
    expect(getCardDefinition(cardId)).toMatchObject({
      nameEn: "Shoutmon (King Version)",
      colors: ["Red"],
      kinds: ["Digimon"],
      level: 4,
      playCost: 5,
      dp: 5000,
      evoCosts: [{ color: "Red", level: 3, memoryCost: 2 }],
      types: ["Mini Dragon"],
    });
    expect(runtimeCompiledCard(cardId)).toMatchObject({ coverage: "full", residual: [] });
  });

  it("gains Blitz when digivolving", async () => {
    const s = setupEngine({
      0: { battleArea: [{ card: redLevel3, as: "base" }], hand: [{ card: cardId, as: "evolving" }] },
    });
    s.state.memory = 1;
    await s.ready();
    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: s.perm("base").permanentId,
        instanceId: s.inst("evolving").instanceId,
      }),
    ).toEqual({ ok: true });
    await settle(() => observe(s.engine).hasKeyword(s.perm("base"), "Blitz"));

    expect(s.state.memory).toBe(-1);
    expect(observe(s.engine).hasKeyword(s.perm("base"), "Blitz")).toBe(true);
  });

  it("gives Piercing only to a host with Blitz in its own text", async () => {
    const s = setupEngine({
      0: {
        battleArea: [
          { card: blitzHost, as: "blitz", under: [cardId] },
          { card: otherHost, as: "other", under: [cardId] },
          { card: cardId, as: "top" },
        ],
      },
    });
    await s.ready();

    expect(observe(s.engine).hasPierce(s.perm("blitz"))).toBe(true);
    expect(observe(s.engine).hasPierce(s.perm("other"))).toBe(false);
    expect(observe(s.engine).hasPierce(s.perm("top"))).toBe(false);
  });

  it("gives no Piercing during the opponent's turn", async () => {
    const s = setupEngine({ 0: { battleArea: [{ card: blitzHost, as: "blitz", under: [cardId] }] } });
    s.state.turnSeat = 1;
    await s.ready();

    expect(observe(s.engine).hasPierce(s.perm("blitz"))).toBe(false);
  });

  it("checks security after its host deletes a Digimon in battle", async () => {
    const s = setupEngine(
      {
        0: { battleArea: [{ card: blitzHost, as: "attacker", under: [cardId] }] },
        1: { battleArea: [{ card: redLevel3, as: "victim", suspended: true }], security: [redLevel3, redLevel3] },
      },
      { autoSelectCards: true, autoDeclineOptional: true },
    );
    await s.ready();
    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("attacker").permanentId,
        target: { kind: "permanent", permanentId: s.perm("victim").permanentId },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.players[1]!.battleArea.length === 0 && s.state.players[1]!.security.length === 1);

    expect(s.state.players[1]!.security).toHaveLength(1);
  });
});
