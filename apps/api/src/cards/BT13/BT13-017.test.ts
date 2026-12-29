import { describe, expect, it } from "vitest";
import { compiled } from "./BT13-017.js";
import { setupEngine, settle } from "../../engine/testkit/harness.js";
import "./BT13-017.js";

describe("BT13-017 Jesmon", () => {
  it("counts only battle-area other Digimon for all three printed scaling clauses", () => {
    const scalingFilters = compiled.effects
      .flatMap((effect) => effect.actions)
      .filter((action) => action.kind === "DeleteByDPBudget")
      .map((action) => action.budgetBonus?.filter)
      .concat(
        compiled.effects
          .flatMap((effect) => effect.actions)
          .filter((action) => action.kind === "ModifyDP")
          .map((action) => action.scaling?.filter),
      );

    expect(scalingFilters).toHaveLength(3);
    expect(scalingFilters.every((filter) => filter?.zone === "battleArea")).toBe(true);
  });

  it("on play adds 2000 to its deletion budget for each other allied Digimon", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT1-012", as: "allyA" },
            { card: "BT1-015", as: "allyB" },
          ],
          hand: [{ card: "BT13-017", as: "jesmon" }],
        },
        1: { battleArea: [{ card: "BT1-024", as: "tenK" }] },
      },
      { autoSelectCards: true, autoAcceptOptional: true },
    );
    s.state.memory = 10;
    await s.ready();

    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("jesmon").instanceId })).toEqual({
      ok: true,
    });
    await settle(() => s.state.players[1]!.battleArea.length === 0);
    expect(s.state.players[1]!.battleArea).toHaveLength(0);

    const tooLarge = setupEngine(
      {
        0: { battleArea: [{ card: "BT1-012" }, { card: "BT1-015" }], hand: [{ card: "BT13-017", as: "jesmon" }] },
        1: { battleArea: [{ card: "BT1-025", as: "target" }] },
      },
      { autoSelectCards: true, autoAcceptOptional: true },
    );
    tooLarge.state.memory = 10;
    await tooLarge.ready();
    expect(
      tooLarge.engine.applyIntent(0, { type: "playCard", instanceId: tooLarge.inst("jesmon").instanceId }),
    ).toEqual({ ok: true });
    await settle();
    expect(tooLarge.state.players[1]!.battleArea).toHaveLength(1);
  });

  it("when digivolving applies the same scaled deletion budget", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT13-016", as: "base" },
            { card: "BT1-012", as: "ally" },
          ],
          hand: [{ card: "BT13-017", as: "jesmon" }],
        },
        1: { battleArea: [{ card: "BT1-021", as: "sevenK" }] },
      },
      { autoSelectCards: true, autoAcceptOptional: true },
    );
    s.state.memory = 10;
    await s.ready();

    const evolutionMaterialId1 = s.perm("base").topCard!.instanceId;
    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: s.perm("base").permanentId,
        instanceId: s.inst("jesmon").instanceId,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("base").stack.some((card) => card.instanceId === evolutionMaterialId1));
    expect(s.perm("base").stack.map((card) => card.instanceId)).toContain(evolutionMaterialId1);
    await settle(() => s.state.players[1]!.battleArea.length === 0);

    const tooLarge = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT13-016", as: "base" }, { card: "BT1-012" }],
          hand: [{ card: "BT13-017", as: "jesmon" }],
        },
        1: { battleArea: [{ card: "BT1-059" }] },
      },
      { autoSelectCards: true, autoAcceptOptional: true },
    );
    tooLarge.state.memory = 10;
    await tooLarge.ready();
    const evolutionMaterialId2 = tooLarge.perm("base").topCard!.instanceId;
    expect(
      tooLarge.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: tooLarge.perm("base").permanentId,
        instanceId: tooLarge.inst("jesmon").instanceId,
      }),
    ).toEqual({ ok: true });
    await settle(() => tooLarge.perm("base").stack.some((card) => card.instanceId === evolutionMaterialId2));
    expect(tooLarge.perm("base").stack.map((card) => card.instanceId)).toContain(evolutionMaterialId2);
    await settle();
    expect(tooLarge.state.players[1]!.battleArea).toHaveLength(1);
  });

  it("requires at least one Digimon and allows multiple targets within the total DP limit", async () => {
    const s = setupEngine({
      0: { hand: [{ card: "BT13-017", as: "jesmon" }] },
      1: {
        battleArea: [
          { card: "BT1-012", as: "first" },
          { card: "BT1-012", as: "second" },
        ],
      },
    });
    s.state.memory = 10;
    await s.ready();
    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("jesmon").instanceId })).toEqual({
      ok: true,
    });
    await settle(() => s.state.pendingDecision?.kind === "chooseTargets");
    const decision = s.decisions.at(-1)!.req;
    expect(decision.options).toMatchObject({ min: 1, max: 2, maxTotalDP: 6000 });
    const respond = (instanceIds: string[]) =>
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: decision.decisionId,
        response: { kind: "chooseTargets", instanceIds },
      });
    expect(respond([]).ok).toBe(false);
    expect(respond([s.perm("first").permanentId, s.perm("second").permanentId])).toEqual({ ok: true });
    await settle(() => s.state.players[1]!.battleArea.length === 0);
    expect(s.state.players[1]!.trash).toHaveLength(2);
  });

  it("gives all allied Digimon +1000 DP for each other Sistermon or Royal Knight", async () => {
    const s = setupEngine({
      0: {
        battleArea: [
          { card: "BT13-017", as: "jesmon" },
          { card: "BT6-082", as: "sistermon" },
          { card: "BT13-040", as: "royalKnight" },
          { card: "BT1-012", as: "other" },
        ],
      },
    });
    const baseDp = new Map(
      ["jesmon", "sistermon", "royalKnight", "other"].map((alias) => [alias, s.perm(alias).currentDP]),
    );
    await s.ready();

    for (const alias of baseDp.keys()) expect(s.perm(alias).currentDP).toBe(baseDp.get(alias)! + 2000);
  });

  it("does not count a Digimon in the breeding area as another Digimon", async () => {
    const s = setupEngine({
      0: {
        battleArea: [{ card: "BT13-017", as: "jesmon" }],
        breeding: "BT1-012",
      },
    });
    await s.ready();

    expect(s.perm("jesmon").currentDP).toBe(11000);
  });
});
