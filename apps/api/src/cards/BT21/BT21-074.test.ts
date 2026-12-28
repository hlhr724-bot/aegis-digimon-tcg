import { EffectTiming } from "@aegis/shared";
import { describe, expect, it } from "vitest";
import { advance } from "../../engine/testkit/advance.js";
import { settle, setupEngine } from "../../engine/testkit/harness.js";
import { observe } from "../../engine/testkit/observe.js";
import { compiled } from "./BT21-074.js";
import "../index.js";
import "../EX7/EX7-048.js";
import "./BT21-054.js";
describe("BT21-074 Satellamon", () => {
  it("protects a Digimon and shares once-per-turn De-Digivolve", () => {
    expect(
      compiled.effects.filter((e) => e.trigger === "OnPlay" || e.trigger === "WhenDigivolving").length,
    ).toBeGreaterThanOrEqual(3);
    expect(compiled.effects).toContainEqual(
      expect.objectContaining({
        trigger: "WhenAttacking",
        frequency: "OncePerTurn",
        actions: [
          expect.objectContaining({ kind: "DeDigivolve", amount: 1, cost: expect.objectContaining({ kind: "trash" }) }),
        ],
      }),
    );
    expect(
      compiled.effects
        .filter((e) => e.trigger === "OnPlay" || e.trigger === "WhenDigivolving")
        .flatMap((effect) => effect.actions)
        .filter((action) => action.kind === "Restrict" && action.restriction === "beReturned"),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          target: expect.objectContaining({ fromSelectionRef: "protectedHost" }),
          cost: expect.objectContaining({ bindHostAs: "protectedHost" }),
        }),
      ]),
    );
    expect(compiled.effects).toContainEqual(
      expect.objectContaining({
        trigger: "WhenLinking",
        isLinked: true,
        actions: [
          expect.objectContaining({
            kind: "Delete",
            target: {
              filter: { controller: "opponent", kind: ["Digimon"], levelComparison: { op: "lte", value: 4 } },
              count: 1,
            },
          }),
        ],
      }),
    );
    const protections = compiled.effects
      .flatMap((effect) => effect.actions)
      .filter((action) => action.kind === "Restrict");
    expect(protections).toHaveLength(4);
    for (const protection of protections) expect(protection).toHaveProperty("byOpponentEffectsOnly", true);
    expect(compiled.linkRequirement).toEqual([{ traits: ["Appmon"], cost: 3 }]);
    expect(compiled.coverage).toBe("full");
    expect(compiled.residual).toEqual([]);
  });

  it("places an Appmon under a Digimon and protects that Digimon", async () => {
    const preferred: string[] = [];
    const s = setupEngine(
      {
        0: {
          hand: [
            { card: "BT21-074", as: "satellamon" },
            { card: "BT21-070", as: "appmon" },
          ],
          battleArea: [
            { card: "BT1-009", as: "host" },
            { card: "BT1-010", as: "otherHost" },
          ],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true, preferInstanceIds: preferred },
    );
    preferred.push(s.perm("host").topCard.instanceId);
    s.state.memory = 10;

    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("satellamon").instanceId })).toEqual({
      ok: true,
    });
    await settle(() => s.perm("host").stack.some((card) => card.cardId === "BT21-070"));

    expect(s.perm("host").stack.map((card) => card.cardId)).toContain("BT21-070");
    expect(s.perm("host").stack).toHaveLength(1);
    expect(observe(s.engine).isRestricted(s.perm("host"), "beReturned")).toBe(true);
    expect(observe(s.engine).isRestricted(s.perm("host"), "cantBeDeDigivolved")).toBe(true);
    expect(observe(s.engine).isRestricted(s.perm("otherHost"), "beReturned")).toBe(false);
    expect(observe(s.engine).isRestricted(s.perm("otherHost"), "cantBeDeDigivolved")).toBe(false);
  });

  it("does not place or protect a host when the optional placement has no eligible card", async () => {
    const s = setupEngine(
      {
        0: {
          hand: [{ card: "BT21-074", as: "satellamon" }],
          battleArea: [{ card: "BT1-009", as: "host" }],
        },
      },
      { autoDeclineOptional: true, autoSelectCards: true },
    );
    s.state.memory = 10;
    await s.ready();

    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("satellamon").instanceId })).toEqual({
      ok: true,
    });
    await settle(() => s.state.players[0]!.battleArea.some((permanent) => permanent.topCard.cardId === "BT21-074"));

    expect(s.perm("host").stack).toHaveLength(0);
    expect(observe(s.engine).isRestricted(s.perm("host"), "beReturned")).toBe(false);
    expect(observe(s.engine).isRestricted(s.perm("host"), "cantBeDeDigivolved")).toBe(false);
  });

  it("publicly refuses the optional placement while preserving an eligible Appmon card", async () => {
    const s = setupEngine(
      {
        0: {
          hand: [
            { card: "BT21-074", as: "satellamon" },
            { card: "BT21-070", as: "appmon" },
          ],
          battleArea: [{ card: "BT1-009", as: "host" }],
        },
      },
      { autoDeclineOptional: true, autoSelectCards: true },
    );
    s.state.memory = 10;
    await s.ready();

    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("satellamon").instanceId })).toEqual({
      ok: true,
    });
    await settle(() => s.state.players[0]!.battleArea.some((permanent) => permanent.topCard.cardId === "BT21-074"));

    expect(s.state.players[0]!.hand.some((card) => card.instanceId === s.inst("appmon").instanceId)).toBe(true);
    expect(observe(s.engine).isRestricted(s.perm("host"), "beReturned")).toBe(false);
  });

  it("blocks an opponent's public return on the protected host but allows it on an unprotected control", async () => {
    const preferred: string[] = [];
    const s = setupEngine(
      {
        0: {
          hand: [
            { card: "BT21-074", as: "satellamon" },
            { card: "BT21-070", as: "appmon" },
          ],
          battleArea: [
            { card: "BT1-019", as: "protected", under: ["BT1-010"] },
            { card: "BT1-019", as: "unprotected", under: ["BT1-010"] },
          ],
        },
        1: {
          battleArea: [{ card: "ST2-04", as: "blueSource" }],
          hand: [
            { card: "ST2-16", as: "cocytusA" },
            { card: "ST2-16", as: "cocytusB" },
          ],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true, preferInstanceIds: preferred },
    );
    const protectedId = s.perm("protected").permanentId;
    const unprotectedId = s.perm("unprotected").permanentId;
    const satellamonHandId = s.inst("satellamon").instanceId;
    const unprotectedTopId = s.perm("unprotected").topCard.instanceId;
    preferred.push(s.perm("protected").topCard.instanceId);
    s.state.memory = 10;
    await s.ready();

    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("satellamon").instanceId })).toEqual({
      ok: true,
    });
    await settle(() => observe(s.engine).isRestricted(s.perm("protected"), "beReturned"));

    preferred.length = 0;
    preferred.push(unprotectedTopId);
    s.state.turnSeat = 1;
    s.state.memory = 10;
    expect(s.engine.applyIntent(1, { type: "playCard", instanceId: s.inst("cocytusA").instanceId })).toEqual({
      ok: true,
    });
    await settle(() => !s.state.players[0]!.battleArea.some((permanent) => permanent.permanentId === unprotectedId));
    expect(s.state.players[0]!.battleArea.some((permanent) => permanent.permanentId === protectedId)).toBe(true);
    expect(s.state.players[1]!.trash.some((card) => card.instanceId === s.inst("cocytusA").instanceId)).toBe(true);
    expect(s.state.memory).toBe(3);

    preferred.length = 0;
    preferred.push(satellamonHandId);
    expect(s.engine.applyIntent(1, { type: "playCard", instanceId: s.inst("cocytusB").instanceId })).toEqual({
      ok: true,
    });
    await settle(() => s.state.players[0]!.hand.some((card) => card.instanceId === satellamonHandId));
    expect(s.state.players[0]!.battleArea.some((permanent) => permanent.permanentId === protectedId)).toBe(true);
    expect(s.state.players[1]!.trash.some((card) => card.instanceId === s.inst("cocytusB").instanceId)).toBe(true);
    expect(s.state.memory).toBe(-4);
  });

  it("blocks an opponent's public De-Digivolve on the protected host but allows it on an unprotected control", async () => {
    const preferred: string[] = [];
    const s = setupEngine(
      {
        0: {
          hand: [
            { card: "BT21-074", as: "satellamon" },
            { card: "BT21-070", as: "appmon" },
          ],
          battleArea: [
            { card: "BT21-045", as: "protected", under: ["BT21-042", "BT21-044"] },
            { card: "BT21-045", as: "unprotected", under: ["BT21-044"] },
          ],
        },
        1: {
          battleArea: [
            { card: "BT21-059", as: "timemonA" },
            { card: "BT21-059", as: "timemonB" },
          ],
          hand: [
            { card: "BT21-070", as: "appmonA" },
            { card: "BT21-070", as: "appmonB" },
          ],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true, preferInstanceIds: preferred },
    );
    const protectedId = s.perm("protected").permanentId;
    const unprotectedId = s.perm("unprotected").permanentId;
    preferred.push(s.perm("protected").topCard.instanceId);
    s.state.memory = 10;
    await s.ready();

    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("satellamon").instanceId })).toEqual({
      ok: true,
    });
    await settle(() => observe(s.engine).isRestricted(s.perm("protected"), "cantBeDeDigivolved"));

    preferred.length = 0;
    preferred.push(s.perm("unprotected").topCard.instanceId);
    s.state.turnSeat = 1;
    s.state.memory = 10;
    expect(
      s.engine.applyIntent(1, {
        type: "linkCard",
        instanceId: s.inst("appmonA").instanceId,
        targetPermanentId: s.perm("timemonA").permanentId,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("unprotected").topCard.cardId === "BT21-044");
    expect(s.perm("protected").topCard.cardId).toBe("BT21-045");
    expect(s.state.players[0]!.battleArea.some((permanent) => permanent.permanentId === unprotectedId)).toBe(true);
    expect(s.perm("timemonA").linked.some((card) => card.instanceId === s.inst("appmonA").instanceId)).toBe(true);
    expect(s.state.memory).toBe(8);

    preferred.length = 0;
    preferred.push(s.perm("protected").topCard.instanceId);
    expect(
      s.engine.applyIntent(1, {
        type: "linkCard",
        instanceId: s.inst("appmonB").instanceId,
        targetPermanentId: s.perm("timemonB").permanentId,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("timemonB").linked.some((card) => card.instanceId === s.inst("appmonB").instanceId));
    expect(s.perm("protected").topCard.cardId).toBe("BT21-045");
    expect(s.perm("protected").stack.map((card) => card.cardId)).toEqual(["BT21-070", "BT21-042", "BT21-044"]);
    expect(s.perm("timemonB").linked.some((card) => card.instanceId === s.inst("appmonB").instanceId)).toBe(true);
    expect(s.state.memory).toBe(6);
  });

  it("lets its controller's own De-Digivolve effect affect the protected Digimon", async () => {
    const preferred: string[] = [];
    const s = setupEngine(
      {
        0: {
          hand: [
            { card: "BT21-074", as: "satellamon" },
            { card: "BT21-070", as: "appmon" },
          ],
          battleArea: [{ card: "BT21-045", as: "protected", under: ["BT21-042", "BT21-044"] }],
          security: ["ST17-13"],
        },
        1: { battleArea: [{ card: "BT1-058", as: "attacker" }] },
      },
      {
        autoAcceptOptional: true,
        autoSelectCards: true,
        preferInstanceIds: preferred,
        declinePrompts: ["digivolve into this card"],
      },
    );
    preferred.push(s.perm("protected").topCard.instanceId);
    s.state.memory = 10;
    await s.ready();

    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("satellamon").instanceId })).toEqual({
      ok: true,
    });
    await settle(() => observe(s.engine).isRestricted(s.perm("protected"), "cantBeDeDigivolved"));

    s.state.turnSeat = 1;
    s.state.memory = 3;
    expect(
      s.engine.applyIntent(1, {
        type: "attack",
        attackerPermanentId: s.perm("attacker").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.events.some((event) => event.kind === "securityChecked") && !observe(s.engine).isAttacking());

    expect(s.perm("protected").topCard.cardId).toBe("BT21-044");
  });

  it("applies the same placement and protection through public When Digivolving", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT21-071", as: "base" }],
          hand: [
            { card: "BT21-074", as: "satellamon" },
            { card: "BT21-070", as: "appmon" },
          ],
        },
      },
      {
        autoAcceptOptional: true,
        autoSelectCards: true,
        declinePrompts: ["trashing 1 card with the [Appmon]/[Three Musketeers] trait"],
      },
    );
    s.state.memory = 4;
    await s.ready();

    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: s.perm("base").permanentId,
        instanceId: s.inst("satellamon").instanceId,
        alternateRequirementIndex: 0,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("base").topCard.cardId === "BT21-074");
    await settle(() => s.perm("base").stack.some((card) => card.instanceId === s.inst("appmon").instanceId));

    expect(s.state.memory).toBe(1);
    expect(observe(s.engine).isRestricted(s.perm("base"), "beReturned")).toBe(true);
    expect(observe(s.engine).isRestricted(s.perm("base"), "cantBeDeDigivolved")).toBe(true);
  });

  it("keeps public protection through the opponent turn and expires at its end", async () => {
    const s = setupEngine(
      {
        0: {
          hand: [
            { card: "BT21-074", as: "satellamon" },
            { card: "BT21-070", as: "appmon" },
          ],
          battleArea: [{ card: "BT1-009", as: "host" }],
          deck: ["BT1-009", "BT1-009", "BT1-009"],
        },
        1: { deck: ["BT1-009", "BT1-009", "BT1-009"], security: [{ card: "BT1-009" }] },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.memory = 10;
    await s.ready();

    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("satellamon").instanceId })).toEqual({
      ok: true,
    });
    await settle(() => observe(s.engine).isRestricted(s.perm("host"), "beReturned"));
    expect(observe(s.engine).isRestricted(s.perm("host"), "cantBeDeDigivolved")).toBe(true);

    await advance(s.engine).runTurn(0);
    s.state.turnSeat = 1;
    s.state.memory = 0;
    const opponentTurn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(1);
    expect(observe(s.engine).isRestricted(s.perm("host"), "beReturned")).toBe(true);
    expect(observe(s.engine).isRestricted(s.perm("host"), "cantBeDeDigivolved")).toBe(true);

    advance(s.engine).endMainPhaseIfOpen(1);
    await opponentTurn;
    expect(observe(s.engine).isRestricted(s.perm("host"), "beReturned")).toBe(false);
    expect(observe(s.engine).isRestricted(s.perm("host"), "cantBeDeDigivolved")).toBe(false);
  });

  it("shares the once-per-turn De-Digivolve budget from public evolution into public attack", async () => {
    const preferred: string[] = [];
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT21-071", as: "host", under: ["BT21-054"] }],
          hand: [
            { card: "BT21-074", as: "satellamon" },
            { card: "BT21-070", as: "cost" },
          ],
        },
        1: {
          battleArea: [{ card: "BT21-072", as: "target", under: ["BT21-063", "BT21-066"] }],
          security: ["BT1-001"],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true, preferInstanceIds: preferred },
    );
    await s.ready();
    preferred.push(s.inst("cost").instanceId, s.perm("host").permanentId);
    s.state.memory = 4;

    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: s.perm("host").permanentId,
        instanceId: s.inst("satellamon").instanceId,
        alternateRequirementIndex: 0,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("host").topCard.instanceId === s.inst("satellamon").instanceId);
    expect(s.perm("host").stack.some((card) => card.instanceId === s.inst("cost").instanceId)).toBe(false);
    expect(s.state.players[0]!.trash.some((card) => card.instanceId === s.inst("cost").instanceId)).toBe(true);
    expect(s.perm("target").topCard.cardId).toBe("BT21-066");
    expect(s.perm("host").stack.map((card) => card.cardId)).toEqual(["BT21-054", "BT21-071"]);
    expect(s.state.memory).toBe(1);

    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("host").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.events.some((event) => event.kind === "securityChecked") && !observe(s.engine).isAttacking());

    expect(s.perm("host").topCard.instanceId).toBe(s.inst("satellamon").instanceId);
    expect(s.perm("host").stack.map((card) => card.cardId)).toEqual(["BT21-054", "BT21-071"]);
    expect(s.perm("target").topCard.cardId).toBe("BT21-066");
    expect(s.state.players[0]!.security).toHaveLength(0);
  });

  it("does not pay the stack-trash cost when the effect is declined", async () => {
    const s = setupEngine(
      {
        0: { battleArea: [{ card: "BT21-074", as: "satellamon", under: [{ card: "BT21-070", as: "cost" }] }] },
        1: { battleArea: [{ card: "BT21-072", as: "target", under: ["BT21-066"] }] },
      },
      { autoDeclineOptional: true, autoSelectCards: true },
    );
    await s.ready();

    await advance(s.engine).fire(EffectTiming.OnUseAttack, s.perm("satellamon"));
    expect(s.perm("satellamon").stack.some((card) => card.instanceId === s.inst("cost").instanceId)).toBe(true);
    expect(s.perm("target").topCard.cardId).toBe("BT21-072");
  });

  it("uses the public attack intent to De-Digivolve an opposing stack", async () => {
    const preferred: string[] = [];
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT21-074", as: "satellamon", under: [{ card: "BT21-070", as: "cost" }] }],
        },
        1: {
          battleArea: [{ card: "BT21-072", as: "target", under: ["BT21-066"], suspended: true }],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true, preferInstanceIds: preferred },
    );
    const targetId = s.perm("target").permanentId;
    const lowerId = s.perm("target").stack[0]!.instanceId;
    preferred.push(s.inst("cost").instanceId, s.perm("target").topCard.instanceId);
    await s.ready();

    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("satellamon").permanentId,
        target: { kind: "permanent", permanentId: s.perm("target").permanentId },
      }),
    ).toEqual({ ok: true });
    await settle(
      () =>
        s.events.some((event) => event.kind === "combatResolved") &&
        !observe(s.engine).isAttacking() &&
        (!s.state.players[1]!.battleArea.some((p) => p.permanentId === targetId) ||
          s.perm("target").topCard.cardId === "BT21-066"),
    );
    expect(s.perm("satellamon").stack.some((card) => card.instanceId === s.inst("cost").instanceId)).toBe(false);
    const target = s.state.players[1]!.battleArea.find((p) => p.permanentId === targetId);
    expect(
      target?.topCard.instanceId === lowerId || s.state.players[1]!.trash.some((c) => c.instanceId === lowerId),
    ).toBe(true);
  });

  it("links for 3 and deletes only the level-4 boundary target", async () => {
    const preferred: string[] = [];
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT21-041", as: "host" }],
          hand: [{ card: "BT21-074", as: "satellamon" }],
        },
        1: {
          battleArea: [
            { card: "BT21-071", as: "level4" },
            { card: "BT21-072", as: "level5" },
          ],
        },
      },
      { autoSelectCards: true, preferInstanceIds: preferred },
    );
    preferred.push(s.perm("level4").topCard.instanceId);
    s.state.memory = 4;
    await s.ready();

    expect(
      s.engine.applyIntent(0, {
        type: "linkCard",
        instanceId: s.inst("satellamon").instanceId,
        targetPermanentId: s.perm("host").permanentId,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.players[1]!.trash.some((card) => card.instanceId === s.inst("level4").instanceId));

    expect(s.state.memory).toBe(1);
    expect(s.state.players[1]!.battleArea.some((card) => card.topCard.instanceId === s.inst("level5").instanceId)).toBe(
      true,
    );
  });

  it("uses the Three Musketeers-text alternate evolution route for 3", async () => {
    const s = setupEngine({
      0: {
        battleArea: [{ card: "BT21-071", as: "scopemon" }],
        hand: [{ card: "BT21-074", as: "satellamon" }],
      },
    });
    s.state.memory = 4;
    await s.ready();

    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: s.perm("scopemon").permanentId,
        instanceId: s.inst("satellamon").instanceId,
        alternateRequirementIndex: 0,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("scopemon").topCard.instanceId === s.inst("satellamon").instanceId);
    expect(s.state.memory).toBe(1);
  });
});

describe("BT21-074 Satellamon — KB Q&A rulings", () => {
  it("accepts a level 4 with [Three Musketeers] in its card text but not its traits for the text-based route (Q4584)", async () => {
    const digivolveFrom = async (baseCardId: string) => {
      const s = setupEngine({
        0: {
          battleArea: [{ card: baseCardId, as: "base" }],
          hand: [{ card: "BT21-074", as: "satellamon" }],
        },
      });
      s.state.memory = 4;
      await s.ready();
      const result = s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: s.perm("base").permanentId,
        instanceId: s.inst("satellamon").instanceId,
        alternateRequirementIndex: 0,
      });
      if (result.ok) await settle(() => s.perm("base").topCard.cardId === "BT21-074");
      return { result, topCardId: s.perm("base").topCard.cardId, memory: s.state.memory };
    };

    const tankmon = await digivolveFrom("EX7-043");
    expect(tankmon.result).toEqual({ ok: true });
    expect(tankmon.topCardId).toBe("BT21-074");
    expect(tankmon.memory).toBe(1);

    const tyrannomon = await digivolveFrom("BT1-016");
    expect(tyrannomon.result).toMatchObject({ ok: false });
    expect(tyrannomon.topCardId).toBe("BT1-016");
    expect(tyrannomon.memory).toBe(4);
  });

  it("trashes a linked Shotmon at rule check once Satellamon digivolves into non-Appmon Gundramon (Q4585)", async () => {
    const digivolveWithLinkedShotmon = async (digivolutionCardId: string) => {
      const s = setupEngine(
        {
          0: {
            battleArea: [{ card: "BT21-074", as: "satellamon", linked: [{ card: "BT21-054", as: "shotmon" }] }],
            hand: [{ card: digivolutionCardId, as: "digivolution" }],
          },
        },
        { autoDeclineOptional: true },
      );
      s.state.memory = 4;
      await s.ready();
      const shotmonId = s.inst("shotmon").instanceId;
      expect(s.perm("satellamon").linked.map((card) => card.instanceId)).toEqual([shotmonId]);

      expect(
        s.engine.applyIntent(0, {
          type: "digivolve",
          permanentId: s.perm("satellamon").permanentId,
          instanceId: s.inst("digivolution").instanceId,
        }),
      ).toEqual({ ok: true });
      await settle(() => s.perm("satellamon").topCard.cardId === digivolutionCardId && !s.state.pendingDecision);
      return {
        linkedIds: s.perm("satellamon").linked.map((card) => card.instanceId),
        trashIds: s.state.players[0]!.trash.map((card) => card.instanceId),
        stack: s.perm("satellamon").stack.map((card) => card.cardId),
        shotmonId,
      };
    };

    const gundramon = await digivolveWithLinkedShotmon("EX7-048");
    expect(gundramon.linkedIds).toEqual([]);
    expect(gundramon.trashIds).toEqual([gundramon.shotmonId]);
    expect(gundramon.stack).toEqual(["BT21-074"]);

    const hadesmon = await digivolveWithLinkedShotmon("BT24-079");
    expect(hadesmon.linkedIds).toEqual([hadesmon.shotmonId]);
    expect(hadesmon.trashIds).toEqual([]);
  });
});
