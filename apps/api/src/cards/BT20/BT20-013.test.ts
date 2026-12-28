import { describe, expect, it } from "vitest";
import { getCardDefinition, Zone } from "@aegis/shared";
import { advance } from "../../engine/testkit/advance.js";
import { setupEngine, settle, type EngineSetup } from "../../engine/testkit/harness.js";
import { observe } from "../../engine/testkit/observe.js";
import "../BT9/BT9-047.js";
import "../ST12/ST12-03.js";
import "./index.js";
import { compiled } from "./BT20-013.js";

describe("BT20-013 BaoHuckmon", () => {
  it("once per turn optionally plays a qualifying name from hand with a two-cost reduction", () => {
    const main = compiled.effects.find((entry) => entry.trigger === "Main");
    expect(main).toMatchObject({ trigger: "Main", frequency: "OncePerTurn" });
    expect(main?.actions[0]).toMatchObject({
      kind: "PlayWithoutCost",
      target: {
        filter: {
          controller: "mine",
          kind: ["Digimon"],
          nameOrTrait: [{ tokens: ["Sistermon", "Gankoomon"], match: "name" }],
        },
        count: 1,
      },
      from: ["hand"],
      payCost: true,
      reduceCostBy: 2,
      optional: true,
    });
    expect(main?.actions).toHaveLength(1);
    expect(compiled.effects.find((entry) => entry.isInherited)).toMatchObject({
      trigger: "YourTurn",
      actions: [{ kind: "ModifyDP", target: { count: "all" }, amount: 1000, duration: "permanent" }],
    });
  });

  it("plays a qualifying name for exactly 2 less and consumes the once-per-turn activation", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT20-013", as: "bao" }],
          hand: [
            { card: "BT20-084", as: "sistermon" },
            { card: "BT20-010", as: "nonMatch" },
            { card: "BT23-099", as: "nonDigimonNameMatch" },
          ],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.memory = 5;
    await s.ready();
    const effects = observe(s.engine).activatableEffects(s.perm("bao")) as { effectKey: string }[];
    expect(effects).toHaveLength(1);
    expect(
      s.engine.applyIntent(0, {
        type: "activateEffect",
        sourceInstanceId: s.perm("bao").topCard.instanceId,
        effectKey: effects[0]!.effectKey,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.players[0]!.battleArea.some((permanent) => permanent.topCard.cardId === "BT20-084"));
    expect(s.state.memory).toBe(2);
    expect(s.state.players[0]!.hand.map((card) => card.instanceId)).toContain(s.inst("nonMatch").instanceId);
    expect(s.state.players[0]!.hand.map((card) => card.instanceId)).toContain(s.inst("nonDigimonNameMatch").instanceId);

    const second = s.give(0, Zone.Hand, { card: "BT20-084", as: "second" });
    const retry = s.engine.applyIntent(0, {
      type: "activateEffect",
      sourceInstanceId: s.perm("bao").topCard.instanceId,
      effectKey: effects[0]!.effectKey,
    });
    expect(retry.ok).toBe(false);
    expect(s.state.players[0]!.hand.map((card) => card.instanceId)).toContain(second.instanceId);
  });

  it("resets the once-per-turn activation after a real opponent turn", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT20-013", as: "bao" }],
          hand: [
            { card: "BT20-084", as: "first" },
            { card: "BT20-084", as: "second" },
          ],
          deck: ["BT1-090", "BT1-090", "BT1-090"],
        },
        1: { deck: ["BT1-090", "BT1-090", "BT1-090"] },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.memory = 5;
    await s.ready();
    const firstEffect = (observe(s.engine).activatableEffects(s.perm("bao")) as { effectKey: string }[])[0]!;
    expect(
      s.engine.applyIntent(0, {
        type: "activateEffect",
        sourceInstanceId: s.perm("bao").topCard.instanceId,
        effectKey: firstEffect.effectKey,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.players[0]!.battleArea.some((permanent) => permanent.topCard.cardId === "BT20-084"));
    expect(s.state.players[0]!.hand.map((card) => card.instanceId)).toContain(s.inst("second").instanceId);
    expect(s.state.memory).toBe(2);

    s.state.turnSeat = 1;
    const opponentTurn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(1);
    advance(s.engine).endMainPhaseIfOpen(1);
    await opponentTurn;
    s.state.turnSeat = 0;
    s.state.memory = 5;
    const ownTurn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);
    expect(s.perm("bao").isSuspended).toBe(false);
    const nextTurnEffects = observe(s.engine).activatableEffects(s.perm("bao")) as { effectKey: string }[];
    expect(nextTurnEffects).toHaveLength(1);
    expect(
      s.engine.applyIntent(0, {
        type: "activateEffect",
        sourceInstanceId: s.perm("bao").topCard.instanceId,
        effectKey: nextTurnEffects[0]!.effectKey,
      }),
    ).toEqual({ ok: true });
    await settle(() =>
      s.state.players[0]!.battleArea.some((permanent) => permanent.topCard.instanceId === s.inst("second").instanceId),
    );
    expect(s.state.players[0]!.security.map((card) => card.instanceId)).not.toContain(s.inst("first").instanceId);
    expect(s.state.players[0]!.battleArea.map((permanent) => permanent.topCard.instanceId)).toContain(
      s.inst("first").instanceId,
    );
    expect(s.state.players[0]!.hand.map((card) => card.instanceId)).not.toContain(s.inst("second").instanceId);
    expect(s.state.memory).toBe(2);
    advance(s.engine).endMainPhaseIfOpen(0);
    await ownTurn;
  });

  it("observably grants +1000 DP to all allies only during its controller's turn", async () => {
    const s = setupEngine({
      0: {
        battleArea: [
          { card: "BT20-014", dp: 7000, as: "host", under: ["BT20-013"] },
          { card: "BT20-010", dp: 1000, as: "ally" },
        ],
      },
      1: { battleArea: [{ card: "BT20-010", dp: 1000, as: "opponent" }] },
    });
    await s.ready();
    expect(s.perm("host").currentDP).toBe(8000);
    expect(s.perm("ally").currentDP).toBe(2000);
    expect(s.perm("opponent").currentDP).toBe(1000);
    s.state.turnSeat = 1;
    await advance(s.engine).recompute();
    expect(s.perm("host").currentDP).toBe(7000);
    expect(s.perm("ally").currentDP).toBe(1000);
  });
  it("allows refusal and matches the alternate Gankoomon name branch", async () => {
    const refused = setupEngine(
      { 0: { battleArea: [{ card: "BT20-013", as: "bao" }], hand: [{ card: "BT20-084", as: "candidate" }] } },
      { autoDeclineOptional: true, autoSelectCards: true },
    );
    refused.state.memory = 5;
    await refused.ready();
    const effect = (observe(refused.engine).activatableEffects(refused.perm("bao")) as { effectKey: string }[])[0]!;
    expect(
      refused.engine.applyIntent(0, {
        type: "activateEffect",
        sourceInstanceId: refused.perm("bao").topCard.instanceId,
        effectKey: effect.effectKey,
      }),
    ).toEqual({ ok: true });
    await settle(() => false, 20);
    expect(
      refused.state.players[0]!.hand.some((card) => card.instanceId === refused.inst("candidate").instanceId),
    ).toBe(true);
    expect(refused.state.memory).toBe(5);

    const gankoomon = setupEngine(
      { 0: { battleArea: [{ card: "BT20-013", as: "bao" }], hand: [{ card: "BT20-057", as: "gankoomon" }] } },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    gankoomon.state.memory = 10;
    await gankoomon.ready();
    const gankEffect = (
      observe(gankoomon.engine).activatableEffects(gankoomon.perm("bao")) as { effectKey: string }[]
    )[0]!;
    expect(
      gankoomon.engine.applyIntent(0, {
        type: "activateEffect",
        sourceInstanceId: gankoomon.perm("bao").topCard.instanceId,
        effectKey: gankEffect.effectKey,
      }),
    ).toEqual({ ok: true });
    await settle(() =>
      gankoomon.state.players[0]!.battleArea.some((permanent) => permanent.topCard.cardId === "BT20-057"),
    );
    expect(gankoomon.state.memory).toBe(4);
  });

  it("plays at full cost when Solarmon prevents cost reductions (Q4295)", async () => {
    const s = setupEngine(
      {
        0: { battleArea: [{ card: "BT20-013", as: "bao" }], hand: [{ card: "BT20-084", as: "candidate" }] },
        1: { battleArea: ["ST12-03"] },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.memory = 5;
    await s.ready();
    const effect = (observe(s.engine).activatableEffects(s.perm("bao")) as { effectKey: string }[])[0]!;

    expect(
      s.engine.applyIntent(0, {
        type: "activateEffect",
        sourceInstanceId: s.perm("bao").topCard.instanceId,
        effectKey: effect.effectKey,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.players[0]!.battleArea.some((permanent) => permanent.topCard.cardId === "BT20-084"));

    expect(s.state.memory).toBe(0);
    expect(s.state.players[0]!.hand.some((card) => card.instanceId === s.inst("candidate").instanceId)).toBe(false);
  });

  it("activates but cannot play through Pomumon's effect-play lock (Q4296)", async () => {
    const s = setupEngine(
      {
        0: { battleArea: [{ card: "BT20-013", as: "bao" }], hand: [{ card: "BT20-084", as: "candidate" }] },
        1: { battleArea: ["BT9-047"] },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.memory = 5;
    await s.ready();
    const effect = (observe(s.engine).activatableEffects(s.perm("bao")) as { effectKey: string }[])[0]!;

    expect(
      s.engine.applyIntent(0, {
        type: "activateEffect",
        sourceInstanceId: s.perm("bao").topCard.instanceId,
        effectKey: effect.effectKey,
      }),
    ).toEqual({ ok: true });
    await settle();

    expect(s.state.players[0]!.hand.some((card) => card.instanceId === s.inst("candidate").instanceId)).toBe(true);
    expect(s.state.players[0]!.battleArea.some((permanent) => permanent.topCard.cardId === "BT20-084")).toBe(false);
    expect(s.state.memory).toBe(5);
  });
});

describe("BT20-013 BaoHuckmon — KB Q&A rulings", () => {
  function activateMain(s: EngineSetup, alias: string) {
    const [effect] = observe(s.engine).activatableEffects(s.perm(alias)) as { effectKey: string }[];
    return s.engine.applyIntent(0, {
      type: "activateEffect",
      sourceInstanceId: s.perm(alias).topCard.instanceId,
      effectKey: effect!.effectKey,
    });
  }

  it("cannot stack both copies' [Main] effects onto one play for a 4-cost reduction (Q4293)", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT20-013", as: "firstBao" },
            { card: "BT20-013", as: "secondBao" },
          ],
          hand: [
            { card: "BT20-084", as: "sistermon" },
            { card: "BT20-084", as: "secondSistermon" },
          ],
        },
      },
      { autoAcceptOptional: false, autoSelectCards: true },
    );
    s.state.memory = 10;
    await s.ready();

    expect(activateMain(s, "firstBao")).toEqual({ ok: true });
    const isFirstBaoPrompt = ({ req }: EngineSetup["decisions"][number]) =>
      req.kind === "selectCards" && req.sourceInstanceId === s.perm("firstBao").topCard.instanceId;
    await settle(() => s.decisions.some(isFirstBaoPrompt));
    expect(activateMain(s, "secondBao").ok).toBe(false);

    const prompt = s.decisions.find(isFirstBaoPrompt)!;
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: prompt.req.decisionId,
        response: { kind: "selectCards", instanceIds: [s.inst("sistermon").instanceId] },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.players[0]!.battleArea.some((permanent) => permanent.topCard.cardId === "BT20-084"));

    const printedCost = getCardDefinition("BT20-084")!.playCost!;
    expect(s.state.memory).toBe(10 - (printedCost - 2));

    // Control: once the first effect has finished, the second copy's [Main] is its own separate play.
    expect(activateMain(s, "secondBao")).toEqual({ ok: true });
    const isSecondBaoPrompt = ({ req }: EngineSetup["decisions"][number]) =>
      req.kind === "selectCards" && req.sourceInstanceId === s.perm("secondBao").topCard.instanceId;
    await settle(() => s.decisions.some(isSecondBaoPrompt));
    const secondPrompt = s.decisions.find(isSecondBaoPrompt)!;
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: secondPrompt.req.decisionId,
        response: { kind: "selectCards", instanceIds: [s.inst("secondSistermon").instanceId] },
      }),
    ).toEqual({ ok: true });
    await settle(
      () => s.state.players[0]!.battleArea.filter((permanent) => permanent.topCard.cardId === "BT20-084").length === 2,
    );
    expect(s.state.memory).toBe(10 - 2 * (printedCost - 2));
  });

  it("adds Gankoomon's own 4-cost reduction to this effect's 2 for a total of 6 (Q4294)", async () => {
    async function playGankoomon(throughBaoHuckmon: boolean): Promise<number> {
      const s = setupEngine(
        { 0: { battleArea: [{ card: "BT20-013", as: "bao" }], hand: [{ card: "BT20-057", as: "gankoomon" }] } },
        { autoAcceptOptional: true, autoSelectCards: true },
      );
      s.state.memory = 10;
      await s.ready();
      const result = throughBaoHuckmon
        ? activateMain(s, "bao")
        : s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("gankoomon").instanceId });
      expect(result).toEqual({ ok: true });
      await settle(() => s.state.players[0]!.battleArea.some((permanent) => permanent.topCard.cardId === "BT20-057"));
      return 10 - s.state.memory;
    }

    const printedCost = getCardDefinition("BT20-057")!.playCost!;
    expect(await playGankoomon(true)).toBe(printedCost - 6);
    expect(await playGankoomon(false)).toBe(printedCost - 4);
  });
});
