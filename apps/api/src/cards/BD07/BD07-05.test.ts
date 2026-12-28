import { getCardDefinition } from "@aegis/shared/cards/registry";
import { describe, expect, it } from "vitest";
import { runtimeCompiledCard } from "#api/engine/effects/interpreter";
import { advance } from "#api/engine/testkit/advance";
import { drainMicrotasks, settle, setupEngine } from "#api/engine/testkit/harness";
import { observe } from "#api/engine/testkit/observe";
import "#api/cards/index";

const cardId = "BD07-05";
const spareSource = "ST3-02";
const target = "BT1-024";
const securityDigimon = "ST1-10";
const vanilla = "BT1-009";
const purpleWizard = "BD05-06";
const deletionOption = "BD05-10";

async function digiBurst(under: string[], opponentDigimon = [{ card: target, as: "target" }]) {
  const s = setupEngine(
    {
      0: { battleArea: [{ card: cardId, as: "rasenmon", under }] },
      1: { battleArea: opponentDigimon, security: [securityDigimon] },
    },
    { autoSelectCards: true, autoAcceptOptional: true },
  );
  await s.ready();
  const effect = observe(s.engine).activatableEffects(s.perm("rasenmon"))[0];
  if (effect !== undefined) {
    s.engine.applyIntent(0, {
      type: "activateEffect",
      sourceInstanceId: s.perm("rasenmon").topCard!.instanceId,
      effectKey: effect.effectKey,
    });
  }
  await drainMicrotasks(80);
  return s;
}

async function attackSecurity(s: ReturnType<typeof setupEngine>) {
  s.engine.applyIntent(0, {
    type: "attack",
    attackerPermanentId: s.perm("rasenmon").permanentId,
    target: { kind: "player" },
  });
  await settle(() => s.state.players[1]!.security.length === 0 && !observe(s.engine).isAttacking(), 5000);
  await drainMicrotasks(40);
  return s.state.players[0]!.battleArea.length;
}

type DefendParams = { security: string[]; options?: number; decline?: boolean };

async function defend({ security, options = 1, decline = false }: DefendParams) {
  const s = setupEngine(
    {
      0: { battleArea: [{ card: cardId, as: "rasenmon" }], security },
      1: {
        battleArea: [{ card: purpleWizard, as: "wizard" }],
        hand: Array.from({ length: options }, (_, index) => ({ card: deletionOption, as: `option${index}` })),
      },
    },
    decline
      ? { autoSelectCards: true, autoDeclineOptional: true }
      : { autoSelectCards: true, autoAcceptOptional: true },
  );
  s.state.turnSeat = 1;
  s.state.memory = 10;
  await s.ready();
  for (let index = 0; index < options; index++) {
    expect(s.engine.applyIntent(1, { type: "playCard", instanceId: s.inst(`option${index}`).instanceId })).toEqual({
      ok: true,
    });
    await settle(() => s.state.players[1]!.trash.length === index + 1 && s.state.pendingDecision === undefined);
    await drainMicrotasks(40);
  }
  return s.state.players[0]!;
}

describe("BD07-05 Rasenmon", () => {
  it("matches the printed card", () => {
    expect(getCardDefinition(cardId)).toMatchObject({
      nameEn: "Rasenmon",
      level: 6,
      playCost: 11,
      dp: 11000,
      evoCosts: [{ color: "Yellow", level: 5, memoryCost: 3 }],
      types: ["Beastkin"],
      rarity: "U",
    });
    expect(runtimeCompiledCard(cardId)).toMatchObject({ coverage: "full", residual: [] });
  });

  it("gives 1 opposing Digimon and their Security Digimon -3000 DP", async () => {
    const s = await digiBurst([spareSource, spareSource, spareSource]);

    expect(s.perm("rasenmon").stack).toHaveLength(1);
    expect(s.perm("target").currentDP).toBe(7000);
    expect(await attackSecurity(s)).toBe(1);
  });

  it("weakens Security Digimon even when the opponent has no Digimon", async () => {
    const s = await digiBurst([spareSource, spareSource], []);

    expect(s.perm("rasenmon").stack).toHaveLength(0);
    expect(await attackSecurity(s)).toBe(1);
  });

  it("does nothing with fewer than 2 digivolution cards", async () => {
    const s = await digiBurst([spareSource]);

    expect(s.perm("rasenmon").stack).toHaveLength(1);
    expect(s.perm("target").currentDP).toBe(10000);
    expect(await attackSecurity(s)).toBe(0);
  });

  it("trashes the top security card to survive an opponent's effect only once per turn", async () => {
    const survivor = await defend({ security: [vanilla, target] });
    expect(survivor.battleArea).toHaveLength(1);
    expect(survivor.security.map((card) => card.cardId)).toEqual([target]);
    expect(survivor.trash.map((card) => card.cardId)).toEqual([vanilla]);

    const deleted = await defend({ security: [vanilla, target], options: 2 });
    expect(deleted.battleArea).toHaveLength(0);
    expect(deleted.security.map((card) => card.cardId)).toEqual([target]);
  });

  it("is deleted without security or when you decline", async () => {
    expect((await defend({ security: [] })).battleArea).toHaveLength(0);
    const declined = await defend({ security: [vanilla], decline: true });
    expect(declined.battleArea).toHaveLength(0);
    expect(declined.security).toHaveLength(1);
  });

  it("does not react to your own effect or to a battle", async () => {
    const s = setupEngine(
      { 0: { battleArea: [{ card: cardId, as: "rasenmon" }], security: [vanilla] } },
      { autoSelectCards: true, autoAcceptOptional: true },
    );
    await s.ready();
    await advance(s.engine).verb.deletePermanent([s.perm("rasenmon").permanentId], "byEffect");
    expect(s.state.players[0]!.battleArea).toHaveLength(0);
    expect(s.state.players[0]!.security).toHaveLength(1);

    const battle = await digiBurst([]);
    expect(await attackSecurity(battle)).toBe(0);
  });
});
