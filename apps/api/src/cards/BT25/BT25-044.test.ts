import { describe, expect, it } from "vitest";
import { advance } from "../../engine/testkit/advance.js";
import { setupEngine, settle } from "../../engine/testkit/harness.js";
import { observe } from "../../engine/testkit/observe.js";
import { compiled as BT25_044 } from "./BT25-044.js";
import { wouldBePlayedSelfReducersFor } from "../../engine/effects/interpreter/registration/reducers.js";
import "../index.js";

describe("BT25-044 Junomon", () => {
  it.each(["hand", "trash"] as const)("GitHub #5318: accepts the printed-cost-8 boundary from %s", async (zone) => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT25-044", as: "junomon" }],
          [zone]: [
            { card: "BT24-040", as: "venusmon" },
            { card: "EX1-029", as: "boundaryAngel" },
          ],
          security: ["BT1-001", "BT1-002", "BT1-003"],
        },
        1: { battleArea: [{ card: "BT1-009", as: "attacker", dp: 15000 }] },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.turnSeat = 1;
    s.state.memory = 5;
    await s.ready();
    expect(
      s.engine.applyIntent(1, {
        type: "attack",
        attackerPermanentId: s.perm("attacker").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await advance(s.engine).finishAttack();
    await s.ready();
    expect(s.state.players[0]!.battleArea.map((permanent) => permanent.topCard.instanceId)).toContain(
      s.inst("boundaryAngel").instanceId,
    );
    expect(s.state.players[0]![zone].map((card) => card.instanceId)).toContain(s.inst("venusmon").instanceId);
    expect(s.state.memory).toBe(5);
    expect(s.state.pendingDecision).toBeUndefined();
  });

  it.each([
    ["hand", 3],
    ["trash", 3],
    ["hand", 5],
    ["trash", 5],
  ] as const)(
    "GitHub #5318: plays a legal Angel from %s at %i starting security while excluding Venusmon",
    async (zone, security) => {
      const s = setupEngine(
        {
          0: {
            battleArea: [{ card: "BT25-044", as: "junomon" }],
            [zone]: [
              { card: "BT24-040", as: "venusmon" },
              { card: "BT25-034", as: "angel" },
            ],
            security: Array(security).fill("BT1-001"),
          },
          1: { battleArea: [{ card: "BT1-009", as: "attacker", dp: 15000 }] },
        },
        { autoAcceptOptional: true, autoSelectCards: true },
      );
      s.state.turnSeat = 1;
      s.state.memory = 5;
      await s.ready();
      expect(
        s.engine.applyIntent(1, {
          type: "attack",
          attackerPermanentId: s.perm("attacker").permanentId,
          target: { kind: "player" },
        }),
      ).toEqual({ ok: true });
      await advance(s.engine).finishAttack();
      await s.ready();
      expect(s.state.players[0]!.security).toHaveLength(security - 1);
      expect(s.state.players[0]![zone].map((card) => card.instanceId)).toContain(s.inst("venusmon").instanceId);
      expect(s.state.players[0]!.battleArea.map((permanent) => permanent.topCard.instanceId)).toContain(
        s.inst("angel").instanceId,
      );
      expect(s.state.players[0]!.battleArea.some((permanent) => permanent.topCard.cardId === "BT24-040")).toBe(false);
      expect(s.state.memory).toBe(5);
      expect(s.state.pendingDecision).toBeUndefined();
    },
  );

  it.each(["hand", "trash"] as const)(
    "GitHub #5318: cannot play printed-cost-12 Venusmon from %s after a security check despite its self discount",
    async (zone) => {
      const s = setupEngine(
        {
          0: {
            battleArea: [{ card: "BT25-044", as: "junomon" }],
            [zone]: [{ card: "BT24-040", as: "venusmon" }],
            security: ["BT1-001", "BT1-002", "BT1-003"],
          },
          1: { battleArea: [{ card: "BT1-009", as: "attacker", dp: 15000 }] },
        },
        { autoAcceptOptional: true, autoSelectCards: true },
      );
      s.state.turnSeat = 1;
      s.state.memory = 5;
      await s.ready();
      expect(
        s.engine.applyIntent(1, {
          type: "attack",
          attackerPermanentId: s.perm("attacker").permanentId,
          target: { kind: "player" },
        }),
      ).toEqual({ ok: true });
      await advance(s.engine).finishAttack();
      await s.ready();
      expect(s.state.players[0]!.security).toHaveLength(2);
      expect(s.state.players[0]![zone].map((card) => card.instanceId)).toContain(s.inst("venusmon").instanceId);
      expect(s.state.players[0]!.battleArea.map((permanent) => permanent.topCard.cardId)).toEqual(["BT25-044"]);
      expect(s.state.pendingDecision).toBeUndefined();
    },
  );

  it("registers its Q7004 conditional self play-cost reducer for effect-driven paid plays", () => {
    expect(wouldBePlayedSelfReducersFor("BT25-044")).toContainEqual(
      expect.objectContaining({
        amount: 5,
        condition: expect.objectContaining({ kind: "totalSecurityCount", op: "lte", value: 6 }),
      }),
    );
  });

  it("places another Digimon on top of security, then trashes both players' top security cards", () => {
    for (const trigger of ["OnPlay", "WhenDigivolving"] as const) {
      const effect = BT25_044.effects?.find((entry) => entry.trigger === trigger);
      expect(effect?.actions).toHaveLength(2);

      const [place, trash] = effect!.actions!;
      expect(place).toMatchObject({
        kind: "SecurityManipulation",
        op: "trashTop",
        controller: "mine",
        amount: 1,
        optional: true,
        abortOnDecline: true,
        cost: {
          kind: "place",
          targetIsPermanent: true,
          destination: "security",
          position: "top",
          faceDown: true,
          target: {
            filter: { controller: "any", excludeSelf: true, kind: ["Digimon"], zone: "battleArea" },
            count: 1,
          },
        },
      });
      expect(trash).toMatchObject({
        kind: "SecurityManipulation",
        op: "trashTop",
        controller: "opponent",
        amount: 1,
      });
    }
  });

  it("keeps the once-per-turn security-removal play effect restricted to Angel/Archangel/Iliad", () => {
    const effect = BT25_044.effects?.find((entry) => entry.trigger === "AllTurns");
    const subtrigger = effect?.actions?.[0] as { event?: string; actions?: unknown[] };
    expect(subtrigger.event).toBe("whenSecurityRemoved");
    expect(effect?.frequency).toBe("OncePerTurn");
    expect(subtrigger.actions?.[0]).toMatchObject({
      kind: "PlayWithoutCost",
      from: ["hand", "trash"],
      payCost: false,
      optional: true,
      preserveOncePerTurnOnDecline: true,
      target: {
        filter: {
          controller: "mine",
          playCostLte: 8,
          nameOrTrait: [{ tokens: ["Angel", "Archangel", "Iliad"], match: "trait" }],
        },
      },
    });
  });

  it("does not trash security when the mandatory placement cost cannot be paid", async () => {
    const s = setupEngine(
      {
        0: { hand: [{ card: "BT25-044", as: "junomon" }], security: ["BT1-001"] },
        1: { security: ["BT1-002"] },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.memory = 12;
    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("junomon").instanceId })).toEqual({
      ok: true,
    });
    await settle(() => s.state.players[0]!.battleArea.some((permanent) => permanent.topCard?.cardId === "BT25-044"));
    expect(s.state.pendingDecision).toBeUndefined();

    expect(s.state.players[0]!.security).toHaveLength(1);
    expect(s.state.players[1]!.security).toHaveLength(1);
  });

  it("pays the placement cost before trashing both security tops", async () => {
    const s = setupEngine(
      {
        0: {
          hand: [{ card: "BT25-044", as: "junomon" }],
          security: ["BT1-001"],
          battleArea: [{ card: "BT1-009", as: "other" }],
        },
        1: { security: ["BT1-002"] },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.memory = 12;
    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("junomon").instanceId })).toEqual({
      ok: true,
    });
    await settle(() => s.state.players[0]!.battleArea.some((permanent) => permanent.topCard?.cardId === "BT25-044"));

    expect(s.state.players[0]!.trash.map((card) => card.cardId)).toEqual(["BT1-009"]);
    expect(s.state.players[1]!.trash.map((card) => card.cardId)).toEqual(["BT1-002"]);
    expect(s.state.players[0]!.security.map((card) => card.cardId)).toEqual(["BT1-001"]);
    expect(s.state.players[1]!.security).toHaveLength(0);
  });

  it("may place an opponent's Digimon as the On Play cost", async () => {
    const s = setupEngine(
      {
        0: {
          hand: [{ card: "BT25-044", as: "junomon" }],
          security: ["BT1-001"],
          battleArea: [{ card: "BT1-010", as: "ownDigimon" }],
        },
        1: {
          battleArea: [{ card: "BT1-009", as: "opponentDigimon" }],
          security: ["BT1-002"],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: false },
    );
    s.state.memory = 12;
    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("junomon").instanceId })).toEqual({
      ok: true,
    });

    await settle(() => s.state.pendingDecision?.kind === "chooseTargets");
    const decision = s.state.pendingDecision!;
    expect(s.decisions.at(-1)?.req.options?.candidateInstanceIds).toContain(s.perm("opponentDigimon").permanentId);
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: decision.decisionId,
        response: { kind: "chooseTargets", instanceIds: [s.perm("opponentDigimon").permanentId] },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.pendingDecision === undefined);

    expect(s.state.players[1]!.battleArea).toHaveLength(0);
    expect(s.state.players[0]!.battleArea.map((permanent) => permanent.permanentId)).toContain(
      s.perm("ownDigimon").permanentId,
    );
    expect(s.state.players[0]!.security).toHaveLength(0);
    expect(s.state.players[0]!.trash.map((card) => card.cardId)).toEqual(["BT1-001"]);
    expect(s.state.players[1]!.security.map((card) => card.cardId)).toEqual(["BT1-002"]);
    expect(s.state.players[1]!.trash.map((card) => card.cardId)).toEqual(["BT1-009"]);
  });

  it("can refuse the On Play security placement while another Digimon is eligible", async () => {
    const s = setupEngine(
      {
        0: {
          hand: [{ card: "BT25-044", as: "junomon" }],
          security: ["BT1-001", "BT1-002"],
          battleArea: [{ card: "BT1-009", as: "other" }],
        },
        1: { security: ["BT1-003"] },
      },
      { autoAcceptOptional: false, autoSelectCards: true },
    );
    s.state.memory = 12;
    const play = s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("junomon").instanceId });
    expect(play).toEqual({ ok: true });
    await settle(() => s.state.pendingDecision?.kind === "optional");
    const decision = s.state.pendingDecision!;
    expect(decision.promptText).toMatch(/security/i);
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: decision.decisionId,
        response: { kind: "optional", accept: false },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.pendingDecision === undefined);
    expect(s.state.players[0]!.battleArea.some((p) => p.topCard?.cardId === "BT25-044")).toBe(true);
    expect(s.state.players[0]!.battleArea.some((p) => p.permanentId === s.perm("other").permanentId)).toBe(true);
    expect(s.state.players[0]!.security).toHaveLength(2);
    expect(s.state.players[1]!.security).toHaveLength(1);
  });

  it("can refuse the When Digivolving security placement while another Digimon is eligible", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT25-039", as: "base" },
            { card: "BT1-009", as: "other" },
          ],
          hand: [{ card: "BT25-044", as: "junomon" }],
          security: ["BT1-001", "BT1-002"],
        },
        1: { security: ["BT1-003"] },
      },
      { autoAcceptOptional: false, autoSelectCards: true },
    );
    s.state.memory = 3;
    const evolve = s.engine.applyIntent(0, {
      type: "digivolve",
      permanentId: s.perm("base").permanentId,
      instanceId: s.inst("junomon").instanceId,
      alternateRequirementIndex: 0,
    });
    expect(evolve).toEqual({ ok: true });
    await settle(() => s.state.pendingDecision?.kind === "optional");
    const decision = s.state.pendingDecision!;
    expect(decision.promptText).toMatch(/security/i);
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: decision.decisionId,
        response: { kind: "optional", accept: false },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.pendingDecision === undefined);
    expect(s.perm("base").topCard.cardId).toBe("BT25-044");
    expect(s.state.players[0]!.battleArea.some((p) => p.permanentId === s.perm("other").permanentId)).toBe(true);
    expect(s.state.players[0]!.security).toHaveLength(2);
    expect(s.state.players[1]!.security).toHaveLength(1);
  });

  it("plays through the legal TS level-5 alternate evolution and resolves both security removals", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT25-039", as: "base" },
            { card: "BT1-009", as: "other" },
          ],
          hand: [{ card: "BT25-044", as: "junomon" }],
          security: ["BT1-001"],
        },
        1: { security: ["BT1-002"] },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.memory = 3;
    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: s.perm("base").permanentId,
        instanceId: s.inst("junomon").instanceId,
        alternateRequirementIndex: 0,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("base").topCard.cardId === "BT25-044");
    expect(s.state.pendingDecision).toBeUndefined();
    expect(s.state.players[0]!.trash).toContainEqual(expect.objectContaining({ cardId: "BT1-009" }));
    expect(s.state.players[1]!.trash).toContainEqual(expect.objectContaining({ cardId: "BT1-002" }));
  });

  it("pays the ordinary yellow level-5 evolution cost", async () => {
    const s = setupEngine(
      { 0: { battleArea: [{ card: "BT25-041", as: "base" }], hand: [{ card: "BT25-044", as: "junomon" }] } },
      { autoDeclineOptional: true, autoSelectCards: true },
    );
    s.state.memory = 4;
    await s.ready();
    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: s.perm("base").permanentId,
        instanceId: s.inst("junomon").instanceId,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("base").topCard?.cardId === "BT25-044");
    expect(s.state.memory).toBe(0);
    expect(s.perm("base").stack.map((card) => card.cardId)).toEqual(["BT25-041"]);
  });

  it("pays the ordinary purple level-5 evolution cost", async () => {
    const s = setupEngine(
      { 0: { battleArea: [{ card: "BT25-083", as: "base" }], hand: [{ card: "BT25-044", as: "junomon" }] } },
      { autoDeclineOptional: true, autoSelectCards: true },
    );
    s.state.memory = 4;
    await s.ready();
    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: s.perm("base").permanentId,
        instanceId: s.inst("junomon").instanceId,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("base").topCard?.cardId === "BT25-044");
    expect(s.state.memory).toBe(0);
    expect(s.perm("base").stack.map((card) => card.cardId)).toEqual(["BT25-083"]);
  });

  it("applies the Q7004 five-cost reduction at six total security and not at seven", async () => {
    const reduced = setupEngine(
      {
        0: {
          hand: [{ card: "BT25-044", as: "junomon" }],
          security: ["BT1-001", "BT1-001", "BT1-001"],
          battleArea: [{ card: "BT1-009", as: "other" }],
        },
        1: { security: ["BT1-002", "BT1-002", "BT1-002"] },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    reduced.state.memory = 7;
    await reduced.ready();
    expect(reduced.engine.applyIntent(0, { type: "playCard", instanceId: reduced.inst("junomon").instanceId })).toEqual(
      { ok: true },
    );
    await settle(() => reduced.state.players[0]!.battleArea.some((p) => p.topCard?.cardId === "BT25-044"));
    expect(reduced.state.memory).toBe(0);

    const unreduced = setupEngine(
      {
        0: {
          hand: [{ card: "BT25-044", as: "junomon" }],
          security: ["BT1-001", "BT1-001", "BT1-001", "BT1-001"],
          battleArea: [{ card: "BT1-009", as: "other" }],
        },
        1: { security: ["BT1-002", "BT1-002", "BT1-002"] },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    unreduced.state.memory = 11;
    await unreduced.ready();
    expect(
      unreduced.engine.applyIntent(0, { type: "playCard", instanceId: unreduced.inst("junomon").instanceId }),
    ).toEqual({ ok: true });
    await settle(() => unreduced.state.players[0]!.battleArea.some((p) => p.topCard?.cardId === "BT25-044"));
    expect(unreduced.state.memory).toBe(-1);
  });

  it("causally stacks two five-cost reductions on an effect-driven Junomon play (Q7004)", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT26-029", as: "tsBase" }],
          security: [{ card: "BT1-001", as: "securityCard" }],
          hand: [
            { card: "BT26-033", as: "jupitermon" },
            { card: "BT25-044", as: "junomon" },
          ],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoChooseOption: true },
    );
    s.state.memory = 6;
    await s.ready();
    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: s.perm("tsBase").permanentId,
        instanceId: s.inst("jupitermon").instanceId,
        useAlternateCost: true,
        alternateRequirementIndex: 0,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.players[0]!.battleArea.some((permanent) => permanent.topCard?.cardId === "BT25-044"));
    expect(s.state.memory).toBe(0);
    expect(s.state.players[0]!.hand.map((card) => card.cardId)).not.toContain("BT25-044");
    expect(s.state.players[0]!.hand.map((card) => card.cardId)).toContain("BT1-001");
  });

  it("reacts once per turn only to removal from its own security and filters the free play", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT25-044", as: "junomon" }],
          hand: [
            { card: "BT25-034", as: "angel" },
            { card: "BT24-030", as: "tooExpensive" },
            { card: "BT1-009", as: "wrongTrait" },
          ],
          security: ["BT1-001", "BT1-002"],
        },
        1: { security: ["BT1-003"] },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    await s.ready();

    await advance(s.engine).verb.trashFromSecurity(1, 1, { fromTop: true });
    expect(s.state.players[0]!.hand.map((card) => card.cardId)).toEqual(["BT25-034", "BT24-030", "BT1-009"]);

    await advance(s.engine).verb.trashFromSecurity(0, 1, { fromTop: true });
    await settle(() => s.state.players[0]!.battleArea.some((permanent) => permanent.topCard?.cardId === "BT25-034"));
    expect(s.state.players[0]!.hand.map((card) => card.cardId)).toEqual(["BT24-030", "BT1-009"]);

    await advance(s.engine).verb.trashFromSecurity(0, 1, { fromTop: true });
    await settle(() => s.state.players[0]!.security.length === 0);
    expect(s.state.players[0]!.hand.map((card) => card.cardId)).toEqual(["BT24-030", "BT1-009"]);
  });

  it("preserves the security-removal play after refusal, then consumes it on acceptance", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT25-044", as: "junomon" }],
          hand: [
            { card: "BT25-034", as: "firstAngel" },
            { card: "BT25-034", as: "secondAngel" },
          ],
          security: ["BT1-001", "BT1-002", "BT1-003"],
        },
        1: { security: ["BT1-004"] },
      },
      { autoAcceptOptional: false, autoSelectCards: true },
    );
    await s.ready();

    const first = advance(s.engine).verb.trashFromSecurity(0, 1, { fromTop: true });
    await settle(() => s.state.pendingDecision?.kind === "selectCards");
    const decline = s.state.pendingDecision!;
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: decline.decisionId,
        response: { kind: "selectCards", instanceIds: [] },
      }),
    ).toEqual({ ok: true });
    await first;
    expect(s.state.players[0]!.hand.map((card) => card.instanceId)).toContain(s.inst("firstAngel").instanceId);
    expect(s.state.players[0]!.security).toHaveLength(2);

    const second = advance(s.engine).verb.trashFromSecurity(0, 1, { fromTop: true });
    await settle(() => s.state.pendingDecision?.kind === "selectCards");
    const accept = s.state.pendingDecision!;
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: accept.decisionId,
        response: { kind: "selectCards", instanceIds: [s.inst("firstAngel").instanceId] },
      }),
    ).toEqual({ ok: true });
    await second;
    await settle(() =>
      s.state.players[0]!.battleArea.some((p) => p.topCard?.instanceId === s.inst("firstAngel").instanceId),
    );
    expect(s.state.players[0]!.battleArea.some((p) => p.topCard?.instanceId === s.inst("firstAngel").instanceId)).toBe(
      true,
    );
    expect(s.state.players[0]!.hand.map((card) => card.instanceId)).toContain(s.inst("secondAngel").instanceId);

    await advance(s.engine).verb.trashFromSecurity(0, 1, { fromTop: true });
    await settle(() => s.state.pendingDecision === undefined);
    expect(s.state.players[0]!.battleArea.filter((p) => p.topCard?.cardId === "BT25-034")).toHaveLength(1);
    expect(s.state.players[0]!.hand.map((card) => card.instanceId)).toContain(s.inst("secondAngel").instanceId);
  });

  it("preserves the security-removal play when the first trigger has no legal card", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT25-044", as: "junomon" }],
          hand: [{ card: "BT1-009", as: "wrongTrait" }],
          deck: [{ card: "BT25-034", as: "laterAngel" }],
          security: ["BT1-001", "BT1-002"],
        },
      },
      { autoAcceptOptional: false, autoSelectCards: true },
    );
    await s.ready();

    await advance(s.engine).verb.trashFromSecurity(0, 1, { fromTop: true });
    expect(s.state.pendingDecision).toBeUndefined();

    await advance(s.engine).verb.draw(0, 1);
    const secondRemoval = advance(s.engine).verb.trashFromSecurity(0, 1, { fromTop: true });
    await settle(() => s.state.pendingDecision?.kind === "selectCards");
    const decision = s.state.pendingDecision!;
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: decision.decisionId,
        response: { kind: "selectCards", instanceIds: [s.inst("laterAngel").instanceId] },
      }),
    ).toEqual({ ok: true });
    await secondRemoval;
    await settle(() =>
      s.state.players[0]!.battleArea.some((p) => p.topCard?.instanceId === s.inst("laterAngel").instanceId),
    );

    expect(s.state.players[0]!.battleArea.some((p) => p.topCard?.instanceId === s.inst("laterAngel").instanceId)).toBe(
      true,
    );
  });

  it("can play the matching free-play card from trash", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT25-044", as: "junomon" }],
          hand: [{ card: "BT1-009", as: "wrongTrait" }],
          trash: [{ card: "BT25-034", as: "angel" }],
          security: ["BT1-001"],
        },
        1: { security: ["BT1-002"] },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    await s.ready();

    await advance(s.engine).verb.trashFromSecurity(0, 1, { fromTop: true });
    await settle(() => s.state.players[0]!.battleArea.some((permanent) => permanent.topCard?.cardId === "BT25-034"));
    expect(s.state.players[0]!.trash.map((card) => card.cardId)).toEqual(["BT1-001"]);
    expect(s.state.players[0]!.hand.map((card) => card.cardId)).toEqual(["BT1-009"]);
  });

  it("resets the Once Per Turn security-removal play on the next own turn", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT25-044", as: "junomon" }],
          hand: [
            { card: "BT25-034", as: "firstAngel" },
            { card: "BT25-034", as: "secondAngel" },
          ],
          security: ["BT1-001", "BT1-002"],
        },
        1: { security: ["BT1-003"] },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    await s.ready();
    await advance(s.engine).verb.trashFromSecurity(0, 1, { fromTop: true });
    await settle(() =>
      s.state.players[0]!.battleArea.some((p) => p.topCard?.instanceId === s.inst("firstAngel").instanceId),
    );
    expect(s.state.players[0]!.battleArea.some((p) => p.topCard?.instanceId === s.inst("firstAngel").instanceId)).toBe(
      true,
    );
    await advance(s.engine).runTurn(0);
    await advance(s.engine).verb.trashFromSecurity(0, 1, { fromTop: true });
    await settle(() =>
      s.state.players[0]!.battleArea.some((p) => p.topCard?.instanceId === s.inst("secondAngel").instanceId),
    );
    expect(s.state.players[0]!.battleArea.some((p) => p.topCard?.instanceId === s.inst("secondAngel").instanceId)).toBe(
      true,
    );
  });

  it("naturally reacts when an opponent security check removes its security card", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT25-044", as: "junomon" }],
          hand: [{ card: "BT25-034", as: "angel" }],
          security: [{ card: "AD1-020", as: "securityEffect" }],
        },
        1: { battleArea: [{ card: "BT1-009", as: "attacker", dp: 7000 }] },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.turnSeat = 1;
    await s.ready();
    expect(
      s.engine.applyIntent(1, {
        type: "attack",
        attackerPermanentId: s.perm("attacker").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(
      () =>
        s.state.players[0]!.battleArea.some((permanent) => permanent.topCard?.cardId === "BT25-034") &&
        !observe(s.engine).isAttacking(),
    );

    const securityEffectResolved = s.events.findIndex(
      (event) => event.kind === "effectResolved" && event.sourceCardId === "AD1-020" && event.timing === "Security",
    );
    expect(securityEffectResolved).toBeGreaterThanOrEqual(0);

    expect(s.state.players[0]!.hand.some((card) => card.instanceId === s.inst("angel").instanceId)).toBe(false);
    expect(observe(s.engine).isAttacking()).toBe(false);
    expect(s.state.players[0]!.security).toHaveLength(0);
    expect(s.state.players[1]!.battleArea).toHaveLength(1);
  });
});

describe("BT25-044 Junomon — KB Q&A rulings", () => {
  it("activates the checked card's [Security] effect before its security-removal effect (Q6315)", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT25-044", as: "junomon" }],
          hand: [{ card: "BT25-034", as: "angel" }],
          security: [{ card: "AD1-020", as: "securityTamer" }],
          deck: ["BT1-009"],
        },
        1: { battleArea: [{ card: "BT1-009", as: "attacker", dp: 7000 }] },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoChooseOption: true },
    );
    s.state.turnSeat = 1;
    await s.ready();

    expect(
      s.engine.applyIntent(1, {
        type: "attack",
        attackerPermanentId: s.perm("attacker").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(
      () =>
        !observe(s.engine).isAttacking() &&
        s.state.players[0]!.battleArea.some((permanent) => permanent.topCard?.cardId === "BT25-034"),
    );

    const securityEffect = s.events.findIndex(
      (event) => event.kind === "effectResolved" && event.sourceCardId === "AD1-020",
    );
    const removalReaction = s.events.findIndex(
      (event) => event.kind === "effectTriggered" && event.sourceCardId === "BT25-044",
    );
    expect(securityEffect).toBeGreaterThanOrEqual(0);
    expect(removalReaction).toBeGreaterThan(securityEffect);
    expect(s.state.players[0]!.battleArea.map((permanent) => permanent.topCard?.instanceId)).toContain(
      s.inst("securityTamer").instanceId,
    );
    expect(s.state.players[0]!.security).toHaveLength(0);
  });
});

describe("GitHub #4915 — Junomon Iliad card scope", () => {
  it.each(["hand", "trash"] as const)("plays Homeros from %s after a security check", async (zone) => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT25-044", as: "junomon" }],
          [zone]: [{ card: "BT24-102", as: "homeros" }],
          security: ["BT1-009"],
        },
        1: { battleArea: [{ card: "BT1-010", as: "attacker", dp: 15000 }] },
      },
      { autoSelectCards: true, autoAcceptOptional: true },
    );
    s.state.turnSeat = 1;
    s.state.memory = 5;
    await s.ready();
    expect(
      s.engine.applyIntent(1, {
        type: "attack",
        attackerPermanentId: s.perm("attacker").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await advance(s.engine).finishAttack();
    await s.ready();
    expect(s.state.players[0]!.battleArea.map((p) => p.topCard.instanceId)).toContain(s.inst("homeros").instanceId);
    expect(s.state.pendingDecision).toBeUndefined();
  });
});
