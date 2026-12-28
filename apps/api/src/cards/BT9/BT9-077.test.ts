import { EffectTiming, getCardDefinition } from "@aegis/shared";
import { describe, expect, it } from "vitest";
import { advance } from "../../engine/testkit/advance.js";
import { setupEngine, settle } from "../../engine/testkit/harness.js";
import { compiled } from "./BT9-077.js";
import "./BT9-071.js";
import "./BT9-079.js";

describe("BT9-077 Matadormon", () => {
  it("matches catalog and Q1871 cost-only trash evolution IR", () => {
    expect(getCardDefinition("BT9-077")).toMatchObject({
      cardId: "BT9-077",
      nameEn: "Matadormon",
      colors: ["Purple"],
      kinds: ["Digimon"],
      level: 5,
      playCost: 7,
      dp: 7000,
      evoCosts: [{ color: "Purple", level: 4, memoryCost: 3 }],
      forms: ["Ultimate"],
      attributes: ["Virus"],
      types: ["Undead"],
    });
    expect(compiled).toMatchObject({
      coverage: "full",
      residual: [],
      effects: [
        {
          trigger: "WhenAttacking",
          actions: [
            { kind: "ModifyDP", amount: 3000, duration: "forTheTurn", optional: true, cost: { kind: "trash" } },
          ],
        },
        {
          trigger: "YourTurn",
          actions: [
            {
              kind: "Replacement",
              event: "wouldDigivolve",
              into: { zone: "trash" },
              actions: [{ kind: "Replacement", mode: "reduceCost", amount: 1 }],
            },
          ],
        },
      ],
    });
  });

  it("may trash an Undead or Dark Animal card when attacking to get +3000 DP", async () => {
    const s = setupEngine(
      { 0: { battleArea: [{ card: "BT9-077", as: "matadormon" }], hand: [{ card: "BT9-073", as: "cost" }] } },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    await advance(s.engine).fire(EffectTiming.OnUseAttack, s.perm("matadormon"));
    expect(s.perm("matadormon").currentDP).toBe(10000);
    expect(s.state.players[0]!.trash.some((card) => card.instanceId === s.inst("cost").instanceId)).toBe(true);
  });

  it("pays 1 less when another effect digivolves it into a card from the trash (Q1871)", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT9-077", as: "matadormon", under: ["BT9-071"] }],
          trash: [{ card: "BT9-079", as: "evolution" }],
          deck: ["BT1-009"],
        },
        1: { security: 2 },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.memory = 5;
    await s.ready();
    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("matadormon").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("matadormon").topCard.instanceId === s.inst("evolution").instanceId);
    expect(s.state.memory).toBe(2);
  });

  it("pays the full cost to digivolve into a card from the hand", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT9-077", as: "matadormon" }],
          hand: [{ card: "BT9-079", as: "evolution" }],
          deck: ["BT1-009"],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.memory = 5;
    await s.ready();
    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: s.perm("matadormon").permanentId,
        instanceId: s.inst("evolution").instanceId,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("matadormon").topCard.instanceId === s.inst("evolution").instanceId);
    expect(s.state.memory).toBe(1);
  });
});
