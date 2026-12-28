import { getCardDefinition } from "@aegis/shared/cards/registry";
import { describe, expect, it } from "vitest";
import { runtimeCompiledCard } from "#api/engine/effects/interpreter";
import { drainMicrotasks, settle, setupEngine } from "#api/engine/testkit/harness";
import { observe } from "#api/engine/testkit/observe";
import "#api/cards/index";

const cardId = "BD07-01";
const filmon = "BD07-03";
const spareSource = "ST3-02";
const vanilla = "BT1-009";

async function digiBurst(under: string[]) {
  const s = setupEngine(
    { 0: { battleArea: [{ card: filmon, as: "host", under }], deck: [vanilla, vanilla] } },
    { autoSelectCards: true, autoAcceptOptional: true },
  );
  await s.ready();
  const effect = observe(s.engine).activatableEffects(s.perm("host"))[0]!;
  expect(
    s.engine.applyIntent(0, {
      type: "activateEffect",
      sourceInstanceId: s.perm("host").topCard!.instanceId,
      effectKey: effect.effectKey,
    }),
  ).toEqual({ ok: true });
  await settle(() => s.perm("host").stack.length === 0);
  await drainMicrotasks(40);
  return s;
}

describe("BD07-01 Pusurimon", () => {
  it("matches the printed card", () => {
    expect(getCardDefinition(cardId)).toMatchObject({
      set: "BD07",
      nameEn: "Pusurimon",
      colors: ["Yellow"],
      kinds: ["DigiEgg"],
      level: 2,
      types: ["Lesser"],
      rarity: "U",
    });
    expect(runtimeCompiledCard(cardId)).toMatchObject({ coverage: "full", residual: [] });
  });

  it("draws 1 card when Digi-Burst trashes it", async () => {
    const s = await digiBurst([cardId, spareSource]);

    expect(s.state.players[0]!.hand.map((card) => card.cardId)).toEqual([vanilla]);
    expect(s.state.players[0]!.deck).toHaveLength(1);
  });

  it("draws nothing when Digi-Burst trashes other cards", async () => {
    const s = await digiBurst([spareSource, spareSource]);

    expect(s.state.players[0]!.hand).toHaveLength(0);
  });
});
