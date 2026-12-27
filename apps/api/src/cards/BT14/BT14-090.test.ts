import { describe, expect, it } from "vitest";
import { compiled } from "./BT14-090.js";
import { settle, setupEngine } from "../../engine/testkit/harness.js";
import "../index.js";

describe("BT14-090", () => {
  it("waives the color requirement with Tai and digivolves Agumon into WarGreymon", () => {
    expect(compiled.effects?.[0]).toMatchObject({ trigger: "Static", actions: [{ kind: "WaiveColorRequirement" }] });
    expect(compiled.effects?.[1]).toMatchObject({
      trigger: "Main",
      actions: [
        {
          kind: "CostGatedBlock",
          optional: true,
          abortOnDecline: true,
          cost: {
            kind: "compound",
            orderPlacedCards: true,
            costs: [
              { kind: "place", bindHostAs: "bt14090Agumon" },
              { kind: "place", host: { filter: { boundRef: "bt14090Agumon" } } },
            ],
          },
          actions: [
            {
              kind: "Digivolve",
              target: { fromSelectionRef: "bt14090Agumon" },
              payCost: false,
              ignoreRequirements: true,
              optional: true,
            },
          ],
        },
      ],
    });
  });

  it("plays an Agumon from hand or trash and adds itself in security", () => {
    expect(compiled.effects?.[2]).toMatchObject({
      trigger: "Security",
      isSecurity: true,
      actions: [{ kind: "PlayWithoutCost" }, { kind: "AddToHandSelf" }],
    });
  });

  it("naturally uses a non-red Tai waiver, places the trash stack, and evolves Agumon", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT12-095", as: "tai" },
            { card: "BT14-007", as: "agumon" },
          ],
          hand: [
            { card: "BT14-090", as: "option" },
            { card: "BT14-101", as: "wargreymon" },
          ],
          trash: ["BT14-012", "BT14-014"],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.memory = 10;
    await s.ready();
    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("option").instanceId })).toEqual({
      ok: true,
    });
    await settle(() => s.perm("agumon").topCard?.cardId === "BT14-101");
    expect(s.perm("agumon").topCard?.cardId).toBe("BT14-101");
    expect(s.perm("agumon").stack.map((card) => card.cardId)).toHaveLength(3);
    expect(s.perm("agumon").stack.map((card) => card.cardId)).toEqual(
      expect.arrayContaining(["BT14-007", "BT14-012", "BT14-014"]),
    );
    expect(s.state.players[0]!.trash.some((card) => card.cardId === "BT14-012")).toBe(false);
    expect(s.state.players[0]!.trash.some((card) => card.cardId === "BT14-014")).toBe(false);
  });

  it("lets the player choose the simultaneous bottom-card order", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT14-007", as: "agumon" }],
          hand: [
            { card: "BT14-090", as: "option" },
            { card: "BT14-101", as: "wargreymon" },
          ],
          trash: [
            { card: "BT14-012", as: "greymon" },
            { card: "BT14-014", as: "metalgreymon" },
          ],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoOrderCards: false },
    );
    s.state.memory = 10;
    await s.ready();

    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("option").instanceId })).toEqual({
      ok: true,
    });
    await settle(() => s.state.pendingDecision?.kind === "orderCards");
    const orderDecision = s.state.pendingDecision!;
    expect(orderDecision.kind).toBe("orderCards");
    expect(s.state.memory).toBe(6);
    expect(s.perm("agumon").stack).toHaveLength(0);
    expect(s.state.players[0]!.trash.map(({ instanceId }) => instanceId)).toEqual(
      expect.arrayContaining([s.inst("greymon").instanceId, s.inst("metalgreymon").instanceId]),
    );
    const metalGreymonId = s.inst("metalgreymon").instanceId;
    const greymonId = s.inst("greymon").instanceId;
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: orderDecision.decisionId,
        response: { kind: "orderCards", order: [metalGreymonId, greymonId] },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("agumon").topCard?.cardId === "BT14-101");

    expect(s.perm("agumon").stack.map(({ cardId }) => cardId)).toEqual(["BT14-014", "BT14-012", "BT14-007"]);
  });

  it("Q2466: may decline the evolution only after placing both required trash cards", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT14-007", as: "agumon" }],
          hand: [
            { card: "BT14-090", as: "option" },
            { card: "BT14-101", as: "wargreymon" },
          ],
          trash: [
            { card: "BT14-012", as: "greymon" },
            { card: "BT14-014", as: "metalgreymon" },
          ],
        },
      },
      { autoAcceptOptional: false, autoSelectCards: true },
    );
    s.state.memory = 10;
    await s.ready();

    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("option").instanceId })).toEqual({
      ok: true,
    });
    await settle(() => s.decisions.filter(({ req }) => req.kind === "optional").length >= 1);
    const activationDecision = s.decisions.filter(({ req }) => req.kind === "optional")[0]!.req;
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: activationDecision.decisionId,
        response: { kind: "optional", accept: true },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.decisions.at(-1)?.req.options?.purpose === "optionalTarget");
    const evolutionDecision = s.decisions.at(-1)!.req;
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: evolutionDecision.decisionId,
        response: { kind: "selectCards", instanceIds: [] },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.players[0]!.trash.some(({ cardId }) => cardId === "BT14-090"));

    expect(s.perm("agumon").topCard.cardId).toBe("BT14-007");
    expect(s.perm("agumon").stack.map(({ cardId }) => cardId)).toEqual(
      expect.arrayContaining(["BT14-012", "BT14-014"]),
    );
    expect(s.perm("agumon").stack).toHaveLength(2);
    expect(s.state.players[0]!.hand.some(({ cardId }) => cardId === "BT14-101")).toBe(true);
  });

  it("keeps both placements and the optional evolution on the same Agumon host", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT12-095", as: "tai" },
            { card: "BT14-007", as: "agumonA" },
            { card: "BT14-007", as: "agumonB" },
          ],
          hand: [
            { card: "BT14-090", as: "option" },
            { card: "BT14-101", as: "wargreymon" },
          ],
          trash: [
            { card: "BT14-012", as: "greymon" },
            { card: "BT14-012", as: "otherGreymon" },
            { card: "BT14-014", as: "metalgreymon" },
          ],
        },
      },
      { autoSelectCards: false },
    );
    s.state.memory = 10;
    await s.ready();

    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("option").instanceId })).toEqual({
      ok: true,
    });
    await settle(() => s.state.pendingDecision?.kind === "optional");
    const activationDecision = s.state.pendingDecision!;
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: activationDecision.decisionId,
        response: { kind: "optional", accept: true },
      }),
    ).toEqual({ ok: true });

    const greymonId = s.inst("greymon").instanceId;
    const metalGreymonId = s.inst("metalgreymon").instanceId;
    const agumonAId = s.perm("agumonA").permanentId;
    const agumonBId = s.perm("agumonB").permanentId;

    await settle(() => s.state.pendingDecision?.kind === "selectCards");
    const firstPaymentDecision = s.state.pendingDecision!;
    const firstPaymentRequest = s.decisions.find(({ req }) => req.decisionId === firstPaymentDecision.decisionId)?.req;
    expect(firstPaymentRequest?.options?.candidateInstanceIds).toEqual([greymonId, s.inst("otherGreymon").instanceId]);
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: firstPaymentDecision.decisionId,
        response: { kind: "selectCards", instanceIds: [greymonId] },
      }),
    ).toEqual({ ok: true });

    await settle(() => s.state.pendingDecision?.kind === "chooseTargets");
    const firstHostDecision = s.state.pendingDecision!;
    const firstHostRequest = s.decisions.find(({ req }) => req.decisionId === firstHostDecision.decisionId)?.req;
    expect(firstHostRequest?.options?.candidateInstanceIds).toEqual(expect.arrayContaining([agumonAId, agumonBId]));
    expect(firstHostRequest?.options?.candidateInstanceIds).not.toEqual(
      expect.arrayContaining([greymonId, metalGreymonId]),
    );
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: firstHostDecision.decisionId,
        response: { kind: "chooseTargets", instanceIds: [agumonAId] },
      }),
    ).toEqual({ ok: true });

    await settle(() => s.state.pendingDecision?.kind === "selectCards");
    expect(s.perm("agumonA").stack.map(({ cardId }) => cardId)).toEqual(
      expect.arrayContaining(["BT14-012", "BT14-014"]),
    );
    expect(s.perm("agumonB").stack).toHaveLength(0);
    const evolutionDecision = s.state.pendingDecision!;
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: evolutionDecision.decisionId,
        response: {
          kind: "selectCards",
          instanceIds: s.decisions.at(-1)!.req.options!.candidateInstanceIds!.slice(0, 1),
        },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("agumonA").topCard?.cardId === "BT14-101");

    expect(s.perm("agumonA").topCard?.cardId).toBe("BT14-101");
    expect(s.perm("agumonA").stack.map(({ cardId }) => cardId)).toEqual(
      expect.arrayContaining(["BT14-007", "BT14-012", "BT14-014"]),
    );
    expect(s.perm("agumonA").stack).toHaveLength(3);
    expect(s.perm("agumonB").stack).toHaveLength(0);
    expect(s.perm("agumonB").topCard?.cardId).toBe("BT14-007");
  });

  it("naturally plays Agumon from hand and returns itself after a Security check", async () => {
    const s = setupEngine(
      {
        0: { battleArea: [{ card: "BT14-058", as: "attacker" }] },
        1: {
          security: [{ card: "BT14-090", as: "securityOption" }],
          hand: [{ card: "BT14-007", as: "agumon" }],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("attacker").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.players[1]!.battleArea.some((permanent) => permanent.topCard?.cardId === "BT14-007"));
    expect(s.state.players[1]!.battleArea.some((permanent) => permanent.topCard?.cardId === "BT14-007")).toBe(true);
    expect(s.state.players[1]!.hand.some((card) => card.cardId === "BT14-090")).toBe(true);
  });
  it("does not consume MetalGreymon as the missing exact Greymon payment", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT12-095", as: "tai" },
            { card: "BT14-007", as: "agumon" },
          ],
          hand: [
            { card: "BT14-090", as: "option" },
            { card: "BT14-101", as: "wargreymon" },
          ],
          trash: [{ card: "BT14-014", as: "metalgreymon" }],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.memory = 10;
    await s.ready();
    const optionId = s.inst("option").instanceId;
    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: optionId })).toEqual({ ok: true });
    await settle(
      () =>
        s.state.pendingDecision === undefined &&
        s.state.players[0]!.trash.some(({ instanceId }) => instanceId === optionId),
    );
    expect(s.state.players[0]!.trash.map(({ instanceId }) => instanceId)).toContain(s.inst("metalgreymon").instanceId);
    expect(s.perm("agumon").stack).toHaveLength(0);
    expect(s.perm("agumon").topCard.cardId).toBe("BT14-007");
    expect(s.state.players[0]!.hand.map(({ instanceId }) => instanceId)).toContain(s.inst("wargreymon").instanceId);
  });
  it.each([["an Agumon X Antibody host", "BT9-008", "BT14-101"]])(
    "rejects %s without consuming either placement",
    async (_label, host, destination) => {
      const s = setupEngine(
        {
          0: {
            battleArea: [
              { card: "BT12-095", as: "tai" },
              { card: host, as: "host" },
            ],
            hand: [
              { card: "BT14-090", as: "option" },
              { card: destination, as: "destination" },
            ],
            trash: [
              { card: "BT14-012", as: "greymon" },
              { card: "BT14-014", as: "metalgreymon" },
            ],
          },
        },
        { autoAcceptOptional: true, autoSelectCards: true },
      );
      s.state.memory = 10;
      await s.ready();
      const optionId = s.inst("option").instanceId;
      const paymentIds = [s.inst("greymon").instanceId, s.inst("metalgreymon").instanceId];
      const destinationId = s.inst("destination").instanceId;
      expect(s.engine.applyIntent(0, { type: "playCard", instanceId: optionId })).toEqual({ ok: true });
      await settle(
        () =>
          s.state.pendingDecision === undefined &&
          s.state.players[0]!.trash.some(({ instanceId }) => instanceId === optionId),
      );
      expect(s.state.players[0]!.trash.map(({ instanceId }) => instanceId)).toEqual(expect.arrayContaining(paymentIds));
      expect(s.perm("host").stack).toHaveLength(0);
      expect(s.perm("host").topCard.cardId).toBe(host);
      expect(s.state.players[0]!.hand.map(({ instanceId }) => instanceId)).toContain(destinationId);
    },
  );

  it("chooses exact WarGreymon while leaving WarGreymon X Antibody in hand", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT14-007", as: "agumon" }],
          hand: [
            { card: "BT14-090", as: "option" },
            { card: "BT9-016", as: "nearDestination" },
            { card: "BT14-101", as: "exactDestination" },
          ],
          trash: ["BT14-012", "BT14-014"],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.memory = 10;
    await s.ready();
    const nearId = s.inst("nearDestination").instanceId;
    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("option").instanceId })).toEqual({
      ok: true,
    });
    await settle(() => s.state.pendingDecision === undefined && s.perm("agumon").topCard.cardId === "BT14-101");
    expect(s.state.players[0]!.hand.map(({ instanceId }) => instanceId)).toContain(nearId);
    expect(s.perm("agumon").stack.map(({ cardId }) => cardId)).toEqual(
      expect.arrayContaining(["BT14-007", "BT14-012", "BT14-014"]),
    );
  });

  it("Security does not play Agumon X Antibody as an exact Agumon", async () => {
    const s = setupEngine(
      {
        0: { battleArea: [{ card: "BT14-058", as: "attacker" }] },
        1: {
          security: [{ card: "BT14-090", as: "option" }],
          hand: [{ card: "BT9-008", as: "nearAgumon" }],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    await s.ready();
    const optionId = s.inst("option").instanceId;
    const nearId = s.inst("nearAgumon").instanceId;
    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("attacker").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(
      () =>
        s.state.pendingDecision === undefined &&
        s.state.players[1]!.hand.some(({ instanceId }) => instanceId === optionId),
    );
    expect(s.state.players[1]!.hand.map(({ instanceId }) => instanceId)).toContain(nearId);
    expect(s.state.players[1]!.battleArea).toHaveLength(0);
  });
});
