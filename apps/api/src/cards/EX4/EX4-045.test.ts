import { describe, expect, it } from "vitest";
import { EffectTiming } from "@aegis/shared";
import { advance } from "../../engine/testkit/advance.js";
import { observe } from "../../engine/testkit/observe.js";
import { setupEngine, settle } from "../../engine/testkit/harness.js";
import { playEx4Card } from "./livePlayTestHelpers.js";
import { ex4CardBehaviorTests } from "./livePlayTestHelpers.js";
import { compiled } from "./EX4-045.js";

describe("EX4-045 MetalGreymon", () => {
  it("may digivolve another own Digimon into a level six or lower Garurumon from hand", () => {
    expect(compiled.effects?.find((entry) => entry.trigger === "WhenDigivolving")?.actions?.[0]).toMatchObject({
      kind: "Digivolve",
      from: ["hand"],
      payCost: true,
      optional: true,
      target: { filter: { controller: "mine", excludeSelf: true } },
      into: { levelComparison: { op: "lte", value: 6 }, nameOrTrait: [{ match: "name", tokens: ["Garurumon"] }] },
      costDelta: -2,
    });
  });

  it("can suspend itself to redirect an opponent attack", () => {
    expect(compiled.effects?.find((entry) => entry.trigger === "OpponentsTurn")).toMatchObject({
      isInherited: true,
      actions: [
        {
          kind: "SubTrigger",
          event: "whenOpponentAttacks",
          actions: [
            {
              kind: "RedirectAttack",
              abortOnDecline: true,
              cost: { kind: "suspend", optional: true, target: { filter: { isSelfRef: true } } },
            },
          ],
        },
      ],
    });
  });

  it("plays through the live engine", async () => {
    const s = await playEx4Card("EX4-045");
    expect(s.state.players[0]!.hand.some((card) => card.instanceId === s.inst("subject").instanceId)).toBe(false);
  });

  it("triggers from a public evolution and permits declining the printed optional evolution", async () => {
    const positive = setupEngine(
      {
        0: {
          battleArea: [
            { card: "EX4-043", as: "sourceBase" },
            { card: "BT1-040", as: "other" },
          ],
          hand: [
            { card: "EX4-045", as: "metalGreymon" },
            { card: "BT1-044", as: "garurumon" },
          ],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoOrderCards: true },
    );
    positive.state.memory = 10;
    await positive.ready();
    expect(
      positive.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: positive.perm("sourceBase").permanentId,
        instanceId: positive.inst("metalGreymon").instanceId,
      }),
    ).toEqual({ ok: true });
    await settle(() => positive.perm("sourceBase").topCard?.cardId === "EX4-045");
    await settle(() => positive.perm("other").topCard?.cardId === "BT1-044");
    expect(positive.perm("sourceBase").stack.map(({ cardId }) => cardId)).toEqual(["EX4-043"]);
    expect(positive.perm("other").stack.map(({ cardId }) => cardId)).toEqual(["BT1-040"]);
    expect(positive.state.memory).toBe(6);

    const declined = setupEngine(
      {
        0: {
          battleArea: [
            { card: "EX4-043", as: "sourceBase" },
            { card: "BT1-031", as: "other" },
          ],
          hand: [
            { card: "EX4-045", as: "metalGreymon" },
            { card: "BT1-036", as: "garurumon" },
          ],
        },
      },
      { autoAcceptOptional: false, autoSelectCards: true, autoOrderCards: true },
    );
    declined.state.memory = 10;
    await declined.ready();
    expect(
      declined.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: declined.perm("sourceBase").permanentId,
        instanceId: declined.inst("metalGreymon").instanceId,
      }),
    ).toEqual({ ok: true });
    await settle(() => declined.state.pendingDecision?.kind === "selectCards");
    const decision = declined.state.pendingDecision!;
    expect(
      declined.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: decision.decisionId,
        response: { kind: "selectCards", instanceIds: [] },
      }),
    ).toEqual({ ok: true });
    await settle(() => declined.state.pendingDecision === undefined);
    expect(declined.perm("sourceBase").topCard?.cardId).toBe("EX4-045");
    expect(declined.perm("other").topCard?.cardId).toBe("BT1-031");
    expect(declined.state.players[0]!.hand.map(({ instanceId }) => instanceId)).toContain(
      declined.inst("garurumon").instanceId,
    );
    expect(declined.state.memory).toBe(7);
  });

  it("ignores wrong-name and over-level candidates after a public source evolution", async () => {
    for (const { targetBase, candidate } of [
      { targetBase: "BT1-040", candidate: "BT1-043" },
      { targetBase: "BT1-025", candidate: "BT13-020" },
    ]) {
      const s = setupEngine(
        {
          0: {
            battleArea: [
              { card: "EX4-043", as: "sourceBase" },
              { card: targetBase, as: "other" },
            ],
            hand: [
              { card: "EX4-045", as: "source" },
              { card: candidate, as: "candidate" },
            ],
          },
        },
        { autoAcceptOptional: true, autoSelectCards: true, autoOrderCards: true },
      );
      s.state.memory = 10;
      await s.ready();
      expect(
        s.engine.applyIntent(0, {
          type: "digivolve",
          permanentId: s.perm("sourceBase").permanentId,
          instanceId: s.inst("source").instanceId,
        }),
      ).toEqual({ ok: true });
      await settle(() => s.perm("sourceBase").topCard?.cardId === "EX4-045");
      await settle();

      expect(s.perm("other").topCard?.cardId).toBe(targetBase);
      expect(s.state.players[0]!.hand.map(({ instanceId }) => instanceId)).toContain(s.inst("candidate").instanceId);
      expect(s.state.memory).toBe(7);
      expect(s.decisions.filter(({ req }) => req.sourceCardId === "EX4-045")).toHaveLength(0);
    }
  });

  it("digivolves another own Digimon into Garurumon from hand for two less", async () => {
    const positive = setupEngine(
      {
        0: {
          battleArea: [
            { card: "EX4-045", as: "source" },
            { card: "BT1-031", as: "other" },
          ],
          hand: [{ card: "BT1-036", as: "garurumon" }],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoOrderCards: true },
    );
    positive.state.memory = 10;
    await positive.ready();
    await advance(positive.engine).fire(EffectTiming.WhenDigivolving, positive.perm("source"));
    await settle(() => positive.perm("other").topCard?.cardId === "BT1-036");
    expect(positive.perm("other").topCard?.cardId).toBe("BT1-036");
    expect(positive.state.memory).toBe(10);

    const negative = setupEngine(
      {
        0: {
          battleArea: [
            { card: "EX4-045", as: "source" },
            { card: "BT1-031", as: "other" },
          ],
          hand: [{ card: "AD1-001", as: "wrongName" }],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoOrderCards: true },
    );
    await negative.ready();
    await advance(negative.engine).fire(EffectTiming.WhenDigivolving, negative.perm("source"));
    await settle();
    expect(negative.perm("other").topCard?.cardId).toBe("BT1-031");
    expect(negative.state.players[0]!.hand.map((card) => card.instanceId)).toContain(
      negative.inst("wrongName").instanceId,
    );
  });

  it("redirects an opponent attack to the inherited host after suspending it", async () => {
    const s = setupEngine(
      {
        0: { battleArea: [{ card: "BT1-010", as: "host", dp: 10000, under: ["EX4-045"] }], security: ["BT1-009"] },
        1: { battleArea: [{ card: "BT1-009", as: "attacker" }] },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoOrderTriggers: true },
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
    await settle(() =>
      s.events.some(
        (event) =>
          event.kind === "attackDeclared" &&
          event.target.kind === "permanent" &&
          event.target.permanentId === s.perm("host").permanentId,
      ),
    );
    expect(s.perm("host").isSuspended).toBe(true);
  });

  it("accepts the level-6 Garurumon boundary and pays its printed cost minus two", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "EX4-045", as: "source" },
            { card: "BT1-040", as: "other" },
          ],
          hand: [{ card: "BT1-044", as: "levelSixGarurumon" }],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoOrderCards: true },
    );
    s.state.memory = 10;
    await s.ready();
    await advance(s.engine).fire(EffectTiming.WhenDigivolving, s.perm("source"));
    await settle(() => s.perm("other").topCard?.cardId === "BT1-044");

    expect(s.perm("other").topCard?.cardId).toBe("BT1-044");
    expect(s.state.memory).toBe(9);
  });

  it("allows declining the optional digivolution", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "EX4-045", as: "source" },
            { card: "BT1-031", as: "other" },
          ],
          hand: [{ card: "BT1-036", as: "garurumon" }],
        },
      },
      { autoDeclineOptional: true, autoSelectCards: true, autoOrderCards: true },
    );
    s.state.memory = 10;
    await s.ready();
    await advance(s.engine).fire(EffectTiming.WhenDigivolving, s.perm("source"));
    await settle();

    expect(s.perm("other").topCard?.cardId).toBe("BT1-031");
    expect(s.state.players[0]!.hand.map((card) => card.instanceId)).toContain(s.inst("garurumon").instanceId);
    expect(s.state.memory).toBe(10);
  });

  it("leaves an opponent attack aimed at the player when the optional redirect is declined", async () => {
    const s = setupEngine(
      {
        0: { battleArea: [{ card: "BT1-010", as: "host", dp: 10000, under: ["EX4-045"] }], security: ["BT1-009"] },
        1: { battleArea: [{ card: "BT1-009", as: "attacker" }] },
      },
      { autoDeclineOptional: true, autoSelectCards: true, autoOrderTriggers: true },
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
    await settle(() => s.events.some((event) => event.kind === "attackDeclared"));
    const attack = s.events.find((event) => event.kind === "attackDeclared");
    expect(attack).toMatchObject({ kind: "attackDeclared", target: { kind: "player" } });
    expect(s.perm("host").isSuspended).toBe(false);
  });
  it("has a printed ＜Blocker＞ on its main side", async () => {
    const s = setupEngine({ 0: { battleArea: [{ card: "EX4-045", as: "host" }] }, 1: {} });
    await s.ready();
    expect(observe(s.engine).hasKeyword(s.perm("host"), "Blocker")).toBe(true);
  });
  ex4CardBehaviorTests("EX4-045");
});
