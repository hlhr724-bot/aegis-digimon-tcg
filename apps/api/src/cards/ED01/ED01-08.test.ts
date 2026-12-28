import { getCardDefinition } from "@aegis/shared/cards/registry";
import { describe, expect, it } from "vitest";
import { runtimeCompiledCard } from "#api/engine/effects/interpreter";
import { advance } from "#api/engine/testkit/advance";
import { attackPlayer } from "#api/engine/testkit/attackPlayer";
import { setupEngine, type PermanentSpec } from "#api/engine/testkit/harness";
import "#api/cards/index";

const cardId = "ED01-08";
const vanillaLevel3 = "BT1-009";
const vanillaLevel4 = "BT1-019";
const vanillaLevel5 = "BT1-020";

type AttackParams = {
  attacker: PermanentSpec;
  others?: string[];
  opponentField?: string[];
  decline?: boolean;
};

async function attackWith({ attacker, others = [], opponentField = [], decline = false }: AttackParams) {
  const s = setupEngine(
    {
      0: { battleArea: [{ ...attacker, as: "attacker" }, ...others] },
      1: { battleArea: opponentField, security: [vanillaLevel3, vanillaLevel3, vanillaLevel3] },
    },
    decline
      ? { autoSelectCards: true, autoDeclineOptional: true }
      : { autoSelectCards: true, autoAcceptOptional: true },
  );
  await s.ready();
  await attackPlayer({ setup: s, seat: 0, attacker: s.perm("attacker") });
  return s;
}

describe("ED01-08 Karatenmon", () => {
  it("matches the printed card", () => {
    expect(getCardDefinition(cardId)).toMatchObject({
      set: "ED01",
      nameEn: "Karatenmon",
      colors: ["Purple"],
      kinds: ["Digimon"],
      level: 5,
      playCost: 8,
      dp: 8000,
      evoCosts: [{ color: "Purple", level: 4, memoryCost: 3 }],
      types: ["Wizard"],
    });
    expect(runtimeCompiledCard(cardId)).toMatchObject({ coverage: "full", residual: [] });
  });

  it("deletes 1 level 4 or lower Digimon once per turn when it attacks alone", async () => {
    const s = await attackWith({
      attacker: { card: cardId },
      opponentField: [vanillaLevel5, vanillaLevel4, vanillaLevel3],
    });
    expect(s.state.players[1]!.battleArea).toHaveLength(2);

    await advance(s.engine).verb.unsuspend([s.perm("attacker").permanentId]);
    await attackPlayer({ setup: s, seat: 0, attacker: s.perm("attacker") });
    expect(s.state.players[1]!.battleArea).toHaveLength(2);
    expect(s.state.players[1]!.security).toHaveLength(1);
  });

  it("deletes nothing with another Digimon in play or against a level 5 Digimon", async () => {
    const accompanied = await attackWith({
      attacker: { card: cardId },
      others: [vanillaLevel3],
      opponentField: [vanillaLevel4],
    });
    expect(accompanied.state.players[1]!.battleArea).toHaveLength(1);

    const highLevel = await attackWith({ attacker: { card: cardId }, opponentField: [vanillaLevel5] });
    expect(highLevel.state.players[1]!.battleArea).toHaveLength(1);
  });

  it("lets its host delete 1 other Digimon to unsuspend once per turn", async () => {
    const s = await attackWith({
      attacker: { card: vanillaLevel5, under: [cardId] },
      others: [vanillaLevel3, vanillaLevel4],
    });
    expect(s.perm("attacker").isSuspended).toBe(false);
    expect(s.state.players[0]!.battleArea).toHaveLength(2);

    await attackPlayer({ setup: s, seat: 0, attacker: s.perm("attacker") });
    expect(s.perm("attacker").isSuspended).toBe(true);
    expect(s.state.players[0]!.battleArea).toHaveLength(2);
  });

  it("keeps the host suspended when the deletion is declined", async () => {
    const s = await attackWith({
      attacker: { card: vanillaLevel5, under: [cardId] },
      others: [vanillaLevel3],
      decline: true,
    });
    expect(s.perm("attacker").isSuspended).toBe(true);
    expect(s.state.players[0]!.battleArea).toHaveLength(2);
  });
});
