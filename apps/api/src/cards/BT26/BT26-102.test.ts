import { describe, expect, it } from "vitest";
import { EffectTiming, getCardDefinition } from "@aegis/shared";
import { advance } from "../../engine/testkit/advance.js";
import { setupEngine, settle } from "../../engine/testkit/harness.js";
import { compiled } from "./BT26-102.js";
import "../index.js";

describe("BT26-102 compiled fidelity", () => {
  it("keeps the Seven Code waiver and complete Security clause while exposing the mixed placement seam", () => {
    const card = compiled;
    expect(getCardDefinition("BT26-102")).toMatchObject({
      nameEn: "Seven Code PAD",
      colors: ["White"],
      kinds: ["Option"],
      playCost: 7,
      types: ["Appmon", "Seven Code"],
    });
    expect(card?.coverage).toBe("full");
    expect(card?.residual).toEqual([]);
    expect(card?.effects?.find((effect) => effect.trigger === "Security")).toMatchObject({
      isSecurity: true,
      actions: [
        {
          kind: "PlayWithoutCost",
          from: ["hand", "trash"],
          payCost: false,
          optional: true,
          target: { filter: { playCostLte: 5, nameOrTrait: [{ tokens: ["Appmon"], match: "trait" }] } },
        },
        { kind: "AddToHandSelf" },
      ],
    });
    expect(card?.effects?.[0]?.actions).toMatchObject([
      {
        kind: "WaiveColorRequirement",
        condition: { kind: "youHave", filter: { kind: ["Digimon", "Tamer"] } },
      },
    ]);
    expect(card?.effects?.[1]?.actions).toMatchObject([
      {
        kind: "PlaceUnder",
        mixedSources: { battleAreaPermanents: true, linkedCards: true, trash: true },
        order: "any",
        trackCount: "sevenCodeMaterials",
        optional: true,
        abortOnDecline: true,
      },
      {
        kind: "Digivolve",
        into: { filter: { nameOrTrait: [{ tokens: ["Dantemon"], match: "nameExact" }] } },
        ignoreRequirements: true,
        payCost: false,
        condition: { kind: "namedCountAtLeast", countSource: "sevenCodeMaterials", count: 6 },
      },
    ]);
  });

  it("waives the white use requirement only while its controller has a Seven Code Digimon or Tamer", async () => {
    const withoutSevenCode = setupEngine({ 0: { hand: [{ card: "BT26-102", as: "option" }] } });
    withoutSevenCode.state.memory = 7;
    await withoutSevenCode.ready();
    expect(
      withoutSevenCode.engine.applyIntent(0, {
        type: "playCard",
        instanceId: withoutSevenCode.inst("option").instanceId,
      }),
    ).toEqual({ ok: false, reason: "color-requirement-unmet" });

    const withSevenCode = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT26-010", as: "sevenCode" }],
          hand: [{ card: "BT26-102", as: "option" }],
        },
      },
      { autoDeclineOptional: true },
    );
    withSevenCode.state.memory = 7;
    await withSevenCode.ready();
    expect(
      withSevenCode.engine.applyIntent(0, { type: "playCard", instanceId: withSevenCode.inst("option").instanceId }),
    ).toEqual({ ok: true });
    await settle(() => withSevenCode.state.players[0]!.trash.some(({ cardId }) => cardId === "BT26-102"));
    expect(withSevenCode.state.memory).toBe(0);
  });

  it("does not treat a Seven Code Option as a Use Req qualifying card", async () => {
    const s = setupEngine({
      0: {
        battleArea: [{ card: "BT26-102", as: "sevenCodeOption" }],
        hand: [{ card: "BT26-102", as: "option" }],
      },
    });
    s.state.memory = 7;
    await s.ready();

    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("option").instanceId })).toEqual({
      ok: false,
      reason: "color-requirement-unmet",
    });
  });

  it("publicly plays an Appmon from hand and adds itself to hand from security", async () => {
    const s = setupEngine(
      {
        0: {
          security: [{ card: "BT26-102", as: "option", faceUp: true }],
          hand: [{ card: "BT21-009", as: "appmon" }],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    await s.ready();

    await advance(s.engine).fireForInstance(EffectTiming.SecuritySkill, s.inst("option"));

    expect(s.state.players[0]!.battleArea.map(({ topCard }) => topCard?.cardId)).toContain("BT21-009");
    expect(s.state.players[0]!.hand.map(({ cardId }) => cardId)).toContain("BT26-102");
  });

  it("still adds itself to hand when the optional Security play is declined", async () => {
    const s = setupEngine(
      {
        0: {
          security: [{ card: "BT26-102", as: "option", faceUp: true }],
          hand: [{ card: "BT21-009", as: "appmon" }],
        },
      },
      { autoDeclineOptional: true },
    );
    await s.ready();

    await advance(s.engine).fireForInstance(EffectTiming.SecuritySkill, s.inst("option"));
    await settle(() => s.state.players[0]!.hand.some(({ cardId }) => cardId === "BT26-102"));

    expect(s.state.players[0]!.hand.map(({ cardId }) => cardId)).toEqual(
      expect.arrayContaining(["BT26-102", "BT21-009"]),
    );
    expect(s.state.players[0]!.battleArea).toHaveLength(0);
  });

  it("Q7183-Q7186: places exactly six mixed-source materials, then may evolve the chosen host", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            {
              card: "BT26-010",
              as: "host",
              linked: [
                { card: "BT26-019", as: "linked1" },
                { card: "BT26-028", as: "linked2" },
              ],
            },
            {
              card: "BT26-037",
              as: "battleMaterial",
              under: [{ card: "BT1-001", as: "shedStack" }],
            },
          ],
          hand: [
            { card: "BT26-102", as: "option" },
            { card: "BT26-086", as: "dantemon" },
          ],
          trash: [
            { card: "BT26-051", as: "trash1" },
            { card: "BT26-063", as: "trash2" },
            { card: "BT26-084", as: "trash3" },
            { card: "BT1-009", as: "nonSevenCode" },
          ],
        },
        1: { security: ["BT1-009", "BT1-010", "BT1-011"] },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoOrderCards: true },
    );
    s.state.memory = 10;
    await s.ready();

    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("option").instanceId })).toEqual({
      ok: true,
    });
    await settle(() => s.perm("host").topCard.cardId === "BT26-086" && s.perm("host").linked.length === 7);

    expect(s.perm("host").stack).toHaveLength(0);
    expect(s.perm("host").linked.map(({ cardId }) => cardId)).toEqual(
      expect.arrayContaining(["BT26-019", "BT26-028", "BT26-037", "BT26-051", "BT26-063", "BT26-084"]),
    );
    expect(s.perm("host").linked).toHaveLength(7);
    expect(s.state.players[0]!.battleArea.some(({ topCard }) => topCard.cardId === "BT26-037")).toBe(false);
    expect(s.state.players[0]!.trash.map(({ cardId }) => cardId)).toContain("BT1-009");
    expect(s.state.players[0]!.trash.map(({ cardId }) => cardId)).toContain("BT1-001");
  });

  it("Q7186 may place all six materials and then decline Dantemon", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT26-010", as: "host" }],
          hand: [
            { card: "BT26-102", as: "option" },
            { card: "BT26-086", as: "dantemon" },
          ],
          trash: [
            { card: "BT26-019", as: "material1" },
            { card: "BT26-028", as: "material2" },
            { card: "BT26-037", as: "material3" },
            { card: "BT26-051", as: "material4" },
            { card: "BT26-063", as: "material5" },
            { card: "BT26-084", as: "material6" },
          ],
        },
      },
      { autoAcceptOptional: false, autoSelectCards: true, autoOrderCards: true },
    );
    s.state.memory = 7;
    const optionId = s.inst("option").instanceId;
    await s.ready();

    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: optionId })).toEqual({ ok: true });
    await settle(() => s.state.pendingDecision?.kind === "optional");
    const placementDecisionId = s.state.pendingDecision!.decisionId;
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: placementDecisionId,
        response: { kind: "optional", accept: true },
      }),
    ).toEqual({ ok: true });
    await settle(
      () =>
        s.state.pendingDecision?.kind === "selectCards" && s.state.pendingDecision.decisionId !== placementDecisionId,
    );
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: s.state.pendingDecision!.decisionId,
        response: { kind: "selectCards", instanceIds: [] },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.players[0]!.trash.some(({ instanceId }) => instanceId === optionId));

    expect(s.perm("host").topCard.cardId).toBe("BT26-010");
    expect(s.perm("host").stack).toHaveLength(6);
    expect(s.state.players[0]!.hand.some(({ cardId }) => cardId === "BT26-086")).toBe(true);
  });

  it("Q7184: with only five materials, places none and does not evolve", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT26-010", as: "host" }],
          hand: [
            { card: "BT26-102", as: "option" },
            { card: "BT26-086", as: "dantemon" },
          ],
          trash: ["BT26-019", "BT26-028", "BT26-037", "BT26-051", "BT26-063"],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoOrderCards: true },
    );
    s.state.memory = 10;
    await s.ready();

    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("option").instanceId })).toEqual({
      ok: true,
    });
    await settle(() => s.state.players[0]!.trash.some(({ cardId }) => cardId === "BT26-102"));

    expect(s.perm("host").topCard.cardId).toBe("BT26-010");
    expect(s.perm("host").stack).toHaveLength(0);
    expect(s.state.players[0]!.trash.filter(({ cardId }) => cardId !== "BT26-102")).toHaveLength(5);
  });
});

describe("BT26-102 Seven Code PAD — KB Q&A rulings", () => {
  it.each(["offered", "reversed"] as const)(
    "places the six cards under the Digimon in the order the player chooses (%s) (Q7185)",
    async (arrangement) => {
      const s = setupEngine(
        {
          0: {
            battleArea: [{ card: "BT26-010", as: "host" }],
            hand: [{ card: "BT26-102", as: "option" }],
            trash: ["BT26-019", "BT26-028", "BT26-037", "BT26-051", "BT26-063", "BT26-084"],
          },
        },
        { autoAcceptOptional: true, autoSelectCards: true, autoOrderCards: false },
      );
      s.state.memory = 7;
      await s.ready();

      expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("option").instanceId })).toEqual({
        ok: true,
      });
      await settle(() => s.state.pendingDecision?.kind === "orderCards");
      const offered = s.decisions.at(-1)!.req.options?.candidateInstanceIds ?? [];
      expect(offered).toHaveLength(6);
      const chosen = arrangement === "offered" ? offered : [...offered].reverse();
      expect(
        s.engine.applyIntent(0, {
          type: "respondDecision",
          decisionId: s.state.pendingDecision!.decisionId,
          response: { kind: "orderCards", order: chosen },
        }),
      ).toEqual({ ok: true });
      await settle(() => s.perm("host").stack.length === 6);

      expect(s.perm("host").stack.map(({ instanceId }) => instanceId)).toEqual(chosen);
    },
  );
});
