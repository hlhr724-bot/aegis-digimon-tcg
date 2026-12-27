import { compiledEffects, EffectTiming, getCardDefinition } from "@aegis/shared";
import { describe, expect, it } from "vitest";
import { advance } from "../../engine/testkit/advance.js";
import { setupEngine, settle } from "../../engine/testkit/harness.js";
import { registeredCompiledCards } from "../../engine/effects/interpreter/compiledCards.js";
import { compiled } from "./EX12-074.js";
import {
  expectFaceUpSecurityCheckedLikeStandard,
  expectFaceUpSecurityEffectTriggers,
  expectFaceUpSecurityStaysRevealed,
  expectShuffleTurnsFaceUpSecurityDown,
  expectUseWithEmptySecurity,
  type FaceUpSecurityOption,
} from "./faceUpSecurityOption.testSupport.js";
import "../index.js";

const CARD_ID = "EX12-074";

describe("EX12-074 Genshi Continent & Ashino Island", () => {
  it("keeps the security attack trigger restricted to your turn and once per turn", () => {
    expect(compiled.effects).toContainEqual(
      expect.objectContaining({
        trigger: "YourTurn",
        isSecurity: true,
        frequency: "OncePerTurn",
        actions: [
          expect.objectContaining({
            kind: "SubTrigger",
            event: "whenAttacking",
            actions: [
              expect.objectContaining({
                kind: "Digivolve",
                target: { sourceRef: "triggerSubject", filter: { controller: "mine", kind: ["Digimon"] }, count: 1 },
                from: ["hand"],
                payCost: true,
                reduceCost: 1,
                optional: true,
              }),
            ],
          }),
        ],
      }),
    );
  });

  it("models the main security swap, reduced Shambala play, and security play limit", () => {
    const main = compiled.effects.find((effect) => effect.trigger === "Main");
    expect(main?.actions).toMatchObject([
      { kind: "SecurityManipulation", op: "toHand", controller: "mine", amount: 1 },
      { kind: "SecurityManipulation", op: "placeAsSecurity", faceUp: true, toTop: false },
      { kind: "PlayWithoutCost", from: ["hand"], payCost: true, reduceCostBy: 3, optional: true },
    ]);

    const security = compiled.effects.find((effect) => effect.trigger === "Security");
    expect(security?.actions[0]).toMatchObject({
      kind: "PlayWithoutCost",
      from: ["hand", "trash"],
      payCost: false,
      optional: true,
      target: { filter: { playCostLte: 5 } },
    });
  });

  it("keeps the Use Req and full-coverage evidence attached to the registered card", () => {
    const registered = registeredCompiledCards.get(CARD_ID)!;

    expect(registered).toMatchObject({ coverage: "full", residual: [] });
    expect(registered.effects[0]).toMatchObject({
      trigger: "Static",
      actions: [
        {
          kind: "WaiveColorRequirement",
          condition: { kind: "youHave", filter: { kind: ["Digimon", "Tamer"] } },
        },
      ],
    });
    expect(registered).toEqual(compiled);
    expect(compiledEffects[CARD_ID]).toBeDefined();
    expect(compiledEffects[CARD_ID]).toEqual(compiled);
  });

  it("does not use the Option without a Shambala card satisfying its Use Req", async () => {
    const s = setupEngine({ 0: { hand: [{ card: CARD_ID, as: "option" }] } });
    s.state.memory = 3;
    await s.ready();

    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("option").instanceId })).toEqual({
      ok: false,
      reason: "color-requirement-unmet",
    });
  });

  it("returns the bottom security card and plays a Shambala card with three memory reduced", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "EX12-006", as: "shambala" }],
          hand: [
            { card: CARD_ID, as: "option" },
            { card: "EX12-006", as: "target" },
          ],
          security: [
            { card: "BT1-101", as: "top" },
            { card: "BT1-102", as: "bottom" },
          ],
        },
        1: { security: ["BT1-101"] },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    await s.ready();
    s.state.memory = 5;

    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("option").instanceId })).toEqual({
      ok: true,
    });
    await settle(
      () =>
        s.state.players[0]!.battleArea.some(
          (permanent) => permanent.topCard?.instanceId === s.inst("target").instanceId,
        ),
      160,
    );

    expect(s.state.players[0]!.hand.some((card) => card.cardId === "BT1-102")).toBe(true);
    expect(s.state.players[0]!.security.at(-1)).toMatchObject({ cardId: CARD_ID, faceUp: true });
    expect(
      s.state.players[0]!.battleArea.some((permanent) => permanent.topCard?.instanceId === s.inst("target").instanceId),
    ).toBe(true);
    expect(s.state.memory).toBe(2);

    // Placing itself as a security card is this Option's final routing, so that movement
    // carries the marker the trash route carries. Without it the client's resolving-Option
    // dock never learns the card is done and holds the right of the screen — with every
    // centre-stage cue queued behind it — until its 45-second failsafe ceiling.
    const optionId = s.inst("option").instanceId;
    expect(
      s.events.some(
        (event) => event.kind === "cardsMoved" && event.optionUsed === true && event.instanceIds.includes(optionId),
      ),
    ).toBe(true);
  });

  it("still places itself when the security stack is empty", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "EX12-006", as: "shambala" }],
          hand: [{ card: CARD_ID, as: "option" }],
        },
        1: { security: ["BT1-101"] },
      },
      { autoSelectCards: true },
    );
    await s.ready();
    s.state.memory = 3;

    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("option").instanceId })).toEqual({
      ok: true,
    });
    await settle(() => s.state.players[0]!.security.at(-1)?.cardId === CARD_ID, 160);

    expect(s.state.players[0]!.security).toHaveLength(1);
    expect(s.state.players[0]!.security.at(-1)).toMatchObject({ cardId: CARD_ID, faceUp: true });
  });

  it("digivolves the attacking Shambala Digimon for one memory from face-up security", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "EX12-006", as: "attacker" }],
          hand: [{ card: "EX12-025", as: "target" }],
          security: [{ card: CARD_ID, as: "security", faceUp: true }],
        },
        1: { security: ["BT1-101"] },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    await s.ready();
    s.state.memory = 3;

    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("attacker").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("attacker").topCard?.instanceId === s.inst("target").instanceId, 160);

    expect(s.perm("attacker").topCard?.cardId).toBe("EX12-025");
    expect(s.state.memory).toBe(2);
    const optional = s.decisions.find(({ req }) => req.options?.purpose === "optionalTarget");
    expect(optional?.req).toMatchObject({
      options: {
        timing: "YourTurn",
        effectText: expect.stringContaining("digivolve into a [Shambala]"),
      },
    });
  });

  it("offers only the attacking Digimon even with allied and opposing evolution bases", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "EX12-006", as: "attacker" },
            { card: "EX12-006", as: "ally" },
          ],
          hand: [
            { card: "EX12-025", as: "target" },
            { card: "EX12-025", as: "otherTarget" },
          ],
          security: [{ card: CARD_ID, as: "security", faceUp: true }],
        },
        1: {
          battleArea: [{ card: "EX12-006", as: "opponent" }],
          security: ["BT1-101"],
        },
      },
      { autoAcceptOptional: true },
    );
    await s.ready();
    s.state.memory = 3;
    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("attacker").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.decisions.some(({ req }) => req.kind === "chooseTargets" || req.kind === "selectCards"), 160);
    expect(s.decisions.filter(({ req }) => req.kind === "chooseTargets")).toHaveLength(0);
    const choice = s.decisions.find(({ req }) => req.kind === "selectCards")!;
    expect(choice.seat).toBe(0);
    expect(choice.req.options?.candidateInstanceIds).toEqual([
      s.inst("target").instanceId,
      s.inst("otherTarget").instanceId,
    ]);
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: choice.req.decisionId,
        response: { kind: "selectCards", instanceIds: [s.inst("target").instanceId] },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("attacker").topCard?.cardId === "EX12-025", 160);
    expect(s.perm("ally").topCard?.cardId).toBe("EX12-006");
    expect(s.perm("opponent").topCard?.cardId).toBe("EX12-006");
    expect(s.state.memory).toBe(2);
  });

  it("uses the face-up security digivolution only once per turn", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "EX12-006", as: "firstAttacker" },
            { card: "EX12-006", as: "secondAttacker" },
          ],
          hand: [
            { card: "EX12-025", as: "firstTarget" },
            { card: "EX12-025", as: "secondTarget" },
          ],
          security: [{ card: CARD_ID, as: "security", faceUp: true }],
        },
        1: { security: ["BT1-101", "BT1-101", "BT1-101"] },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.memory = 10;
    await s.ready();

    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("firstAttacker").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("firstAttacker").topCard?.cardId === "EX12-025");
    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("secondAttacker").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle();

    expect(s.perm("secondAttacker").topCard?.cardId).toBe("EX12-006");
    expect(s.state.players[0]!.hand.filter(({ cardId }) => cardId === "EX12-025")).toHaveLength(1);
  });

  it("resolves Execute before Kunlun's pending End of Your Turn effect", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT26-104", as: "kunlun" },
            { card: "BT26-014", as: "attacker", under: [{ card: "EX12-004", as: "execute" }] },
          ],
          hand: [
            { card: "EX12-065", as: "target" },
            { card: "EX12-070", as: "option" },
            { card: "EX12-063", as: "payment" },
          ],
          deck: ["BT1-009", "BT1-010"],
          security: [{ card: CARD_ID, as: "security", faceUp: true }],
        },
        1: { battleArea: [{ card: "EX12-033", as: "counter" }], security: ["BT1-101"] },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    await s.ready();
    const turn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);

    expect(s.engine.applyIntent(0, { type: "endPhase" })).toEqual({ ok: true });
    await settle(() => s.events.some((event) => event.kind === "counterWindowOpened"));

    expect(s.perm("attacker").topCard?.cardId).toBe("EX12-065");
    expect(s.perm("kunlun").isSuspended).toBe(true);
    expect(s.state.players[0]!.hand.some(({ instanceId }) => instanceId === s.inst("option").instanceId)).toBe(false);
    expect(
      s.state.players[0]!.battleArea.some(({ topCard }) => topCard?.instanceId === s.inst("option").instanceId),
    ).toBe(true);

    const counterIndex = s.events.findIndex((event) => event.kind === "counterWindowOpened");
    const kunlunEffectIndex = s.events.findIndex(
      (event) => event.kind === "effectResolved" && event.sourceCardId === "BT26-104",
    );
    expect(kunlunEffectIndex).toBeGreaterThanOrEqual(0);
    expect(kunlunEffectIndex).toBeLessThan(counterIndex);

    const opened = s.events.find((event) => event.kind === "counterWindowOpened");
    if (opened?.kind !== "counterWindowOpened") throw new Error("counter window did not open");
    const eligible = opened.eligibleCounters.find(
      (entry) => entry.instanceId === s.perm("counter").topCard!.instanceId,
    );
    expect(eligible).toBeDefined();
    expect(
      s.engine.applyIntent(1, {
        type: "respondCounter",
        sourceInstanceId: eligible!.instanceId,
        effectKey: eligible!.effectKey,
      }),
    ).toEqual({ ok: true });
    await turn;
  });

  it("plays a qualifying Shambala card from trash and rejects a card over the security limit", async () => {
    const s = setupEngine(
      {
        0: {
          trash: [
            { card: "EX12-025", as: "valid" },
            { card: "EX12-063", as: "tooExpensive" },
          ],
          security: [{ card: CARD_ID, as: "security", faceUp: true }],
        },
        1: { security: ["BT1-101"] },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    await s.ready();

    await advance(s.engine).fireForInstance(EffectTiming.SecuritySkill, s.inst("security"));
    await settle(() =>
      s.state.players[0]!.battleArea.some((permanent) => permanent.topCard?.instanceId === s.inst("valid").instanceId),
    );

    expect(
      s.state.players[0]!.battleArea.some((permanent) => permanent.topCard?.instanceId === s.inst("valid").instanceId),
    ).toBe(true);
    expect(s.state.players[0]!.trash.some((card) => card.instanceId === s.inst("tooExpensive").instanceId)).toBe(true);
  });

  it("activates its Security play when checked while already face-up", async () => {
    const s = setupEngine(
      {
        0: { battleArea: [{ card: "EX12-006", as: "attacker" }] },
        1: {
          trash: [{ card: "EX12-025", as: "target" }],
          security: [{ card: CARD_ID, as: "security", faceUp: true }],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    await s.ready();

    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("attacker").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.players[1]!.battleArea.some(({ topCard }) => topCard?.cardId === "EX12-025"));

    expect(
      s.state.players[1]!.battleArea.some(({ topCard }) => topCard?.instanceId === s.inst("target").instanceId),
    ).toBe(true);
    expect(s.state.players[1]!.trash.map(({ instanceId }) => instanceId)).toContain(s.inst("security").instanceId);
  });

  it("does not use the Security effect when a different seat's security is checked", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "EX12-006", as: "attacker" }],
          hand: [{ card: "BT26-104", as: "candidate" }],
          security: [{ card: CARD_ID, as: "ownSecurity", faceUp: true }],
        },
        1: {
          security: [{ card: "BT1-101", as: "opponentSecurity", faceUp: true }],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    await s.ready();

    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("attacker").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle();

    expect(
      s.state.players[0]!.battleArea.some(({ topCard }) => topCard?.instanceId === s.inst("candidate").instanceId),
    ).toBe(false);
    expect(s.state.players[0]!.hand.some(({ instanceId }) => instanceId === s.inst("candidate").instanceId)).toBe(true);
    expect(s.state.players[0]!.security.map(({ instanceId }) => instanceId)).toEqual([
      s.inst("ownSecurity").instanceId,
    ]);
  });

  it("is not enabled by a resident Option carrying the Use Req. trait", () => {
    const s = setupEngine({
      0: {
        battleArea: [{ card: "EX12-071", as: "residentOption" }],
        hand: [{ card: CARD_ID, as: "useReqOption" }],
      },
    });
    s.state.memory = 10;

    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("useReqOption").instanceId })).toEqual({
      ok: false,
      reason: "color-requirement-unmet",
    });
  });

  it("matches the complete catalog identity", () => {
    expect(getCardDefinition(CARD_ID)).toMatchObject({
      nameEn: "Genshi Continent & Ashino Island",
      colors: ["White"],
      kinds: ["Option"],
      playCost: 3,
      dp: 0,
      evoCosts: [],
      types: ["Shambala", "SW", "TB"],
    });
  });
});

describe("EX12-074 Genshi Continent & Ashino Island — KB Q&A rulings", () => {
  const option: FaceUpSecurityOption = {
    cardId: CARD_ID,
    useRequirementCard: "EX12-009",
    securityPlayCard: "EX12-009",
  };

  it("can be used with 0 security cards and only places itself face up (Q6892)", async () => {
    await expectUseWithEmptySecurity(option);
  });

  it("stays revealed as a face-up security card that otherwise counts as a normal one (Q6893)", async () => {
    await expectFaceUpSecurityStaysRevealed(option);
  });

  it("is checked while left revealed and otherwise resolves like a standard check (Q6894)", async () => {
    await expectFaceUpSecurityCheckedLikeStandard(option);
  });

  it("triggers its [Security] effect when checked face up (Q6895)", async () => {
    await expectFaceUpSecurityEffectTriggers(option);
  });

  it("turns face down when its security stack is shuffled and stays face down (Q6896)", async () => {
    await expectShuffleTurnsFaceUpSecurityDown(option);
  });

  it("lets Kunlun's pending [End of Your Turn] effect activate after <Execute> and this card's {Security} effect digivolve the attacker (Q7190)", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT26-104", as: "kunlun" },
            { card: "BT26-014", as: "attacker", under: [{ card: "EX12-004", as: "execute" }] },
          ],
          hand: [
            { card: "EX12-065", as: "tenteiHachibushu" },
            { card: "EX12-070", as: "option" },
            { card: "EX12-063", as: "payment" },
          ],
          deck: ["BT1-009", "BT1-010"],
          security: [{ card: CARD_ID, as: "security", faceUp: true }],
        },
        1: { battleArea: [{ card: "EX12-033", as: "counter" }], security: ["BT1-101"] },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    await s.ready();
    const turn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);

    expect(s.engine.applyIntent(0, { type: "endPhase" })).toEqual({ ok: true });
    await settle(() => s.events.some((event) => event.kind === "counterWindowOpened"));

    expect(s.perm("attacker").topCard.cardId).toBe("EX12-065");
    expect(s.perm("kunlun").isSuspended).toBe(true);
    const digivolvedIndex = s.events.findIndex((event) => event.kind === "digivolved" && event.cardId === "EX12-065");
    const genshiIndex = s.events.findIndex(
      (event) => event.kind === "effectResolved" && event.sourceCardId === CARD_ID,
    );
    const kunlunIndex = s.events.findLastIndex(
      (event) => event.kind === "effectResolved" && event.sourceCardId === "BT26-104",
    );
    const counterIndex = s.events.findIndex((event) => event.kind === "counterWindowOpened");
    expect(genshiIndex).toBeGreaterThanOrEqual(0);
    expect(digivolvedIndex).toBeGreaterThanOrEqual(0);
    expect(kunlunIndex).toBeGreaterThan(digivolvedIndex);
    expect(kunlunIndex).toBeLessThan(counterIndex);
    expect(
      s.state.players[0]!.battleArea.some(({ topCard }) => topCard.instanceId === s.inst("option").instanceId),
    ).toBe(true);

    expect(s.engine.applyIntent(1, { type: "respondCounter" })).toEqual({ ok: true });
    await turn;
  });
});

describe("Discord October 5 report regressions", () => {
  it("1556715929973424128: security When Attacking cannot wait until Ciel de-digivolves at block", async () => {
    const preferred: string[] = [];
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "EX12-076", as: "susano", under: ["EX12-004", "EX12-031"] }],
          security: [{ card: "EX12-074", faceUp: true }],
          hand: ["EX12-047"],
          deck: ["BT1-009"],
        },
        1: {
          battleArea: [
            { card: "BT23-077", as: "ciel", dp: 20000 },
            { card: "BT1-009", as: "bait" },
          ],
          security: ["BT1-009", "BT1-009"],
        },
      },
      {
        autoAcceptOptional: true,
        autoSelectCards: true,
        autoChooseOption: true,
        preferInstanceIds: preferred,
        declinePrompts: ["＜Raid＞"],
      },
    );
    preferred.push(s.inst("bait").instanceId);
    await s.ready();
    const loop = s.engine.startTurnLoop();
    await advance(s.engine).waitForMainPhase(0);
    expect(s.engine.applyIntent(0, { type: "endPhase" })).toEqual({ ok: true });
    await settle(() => s.engine.combat.hasOpenCounterWindow || s.engine.combat.hasOpenBlockWindow);
    if (s.engine.combat.hasOpenCounterWindow) s.engine.applyIntent(1, { type: "respondCounter" });
    await settle(() => s.engine.combat.hasOpenBlockWindow);
    expect(s.engine.applyIntent(1, { type: "declareBlock", blockerPermanentId: s.perm("ciel").permanentId })).toEqual({
      ok: true,
    });
    await advance(s.engine).finishAttack();
    expect(s.events.some((e) => e.kind === "digivolved" && e.cardId === "EX12-047")).toBe(false);
    expect(s.state.players[0]!.hand.some((c) => c.cardId === "EX12-047")).toBe(true);
    s.engine.applyIntent(0, { type: "surrender" });
    await loop;
  });
});
