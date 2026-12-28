import { describe, expect, it } from "vitest";
import { observe } from "#api/engine/testkit/observe";
import { setupEngine, settle, type EngineSetup } from "#api/engine/testkit/harness";
import "#api/cards/index";

const security = ["BT1-009", "BT1-010", "BT1-011", "BT1-012"];

function attack(s: EngineSetup, targetAlias?: string): void {
  expect(
    s.engine.applyIntent(0, {
      type: "attack",
      attackerPermanentId: s.perm("attacker").permanentId,
      target:
        targetAlias === undefined
          ? { kind: "player" }
          : { kind: "permanent", permanentId: s.perm(targetAlias).permanentId },
    }),
  ).toEqual({ ok: true });
}

async function counterWith(s: EngineSetup, alias: string): Promise<void> {
  await settle(() => s.state.combatWindow?.kind === "counter");
  const opened = s.events.find((event) => event.kind === "counterWindowOpened");
  const counters = opened?.kind === "counterWindowOpened" ? opened.eligibleCounters : [];
  const counter = counters.find(({ instanceId }) => instanceId === s.perm(alias).topCard.instanceId);
  expect(
    s.engine.applyIntent(1, {
      type: "respondCounter",
      sourceInstanceId: counter!.instanceId,
      effectKey: counter!.effectKey,
    }),
  ).toEqual({ ok: true });
}

async function finishAttack(s: EngineSetup): Promise<void> {
  await settle(() => !observe(s.engine).isAttacking() && s.state.pendingDecision === undefined, 1000);
}

function checks(s: EngineSetup): number {
  return s.events.filter((event) => event.kind === "securityChecked").length;
}

function effectBattles(s: EngineSetup): number {
  return s.events.filter((event) => event.kind === "battleCompared" && event.effectBattle !== undefined).length;
}

describe("Piercing when the opponent's effect starts the battle", () => {
  it.each([
    {
      route: "after redirecting the attack",
      under: ["EX14-027", "EX14-057"],
      hand: ["BT1-009"],
      suspended: false,
      target: undefined,
    },
    {
      route: "after surviving the attack's battle",
      under: ["EX14-057"],
      hand: ["BT1-009", "BT1-010"],
      suspended: true,
      target: "belphemon",
    },
  ])("checks security for Alphamon when Rage Mode battles it and loses $route", async (scenario) => {
    const s = setupEngine(
      {
        0: { battleArea: [{ card: "BT27-103", as: "attacker", dp: 20000 }] },
        1: {
          battleArea: [{ card: "EX14-056", as: "belphemon", under: scenario.under, suspended: scenario.suspended }],
          hand: scenario.hand,
          deck: ["BT1-013", "BT1-014"],
          security,
        },
      },
      {
        autoAcceptOptional: true,
        autoSelectCards: true,
        declinePrompts: ["Alphamon: Ouryuken"],
      },
    );
    await s.ready();
    attack(s, scenario.target);
    await finishAttack(s);

    expect(effectBattles(s)).toBe(2);
    expect(checks(s)).toBe(2);
    expect(s.state.players[1]!.security).toHaveLength(2);
  });

  it.each([
    { attacker: "a Piercing attacker that wins", card: "BT1-026", dp: 30000, expected: 1 },
    { attacker: "a winning attacker without Piercing", card: "BT1-025", dp: 30000, expected: 0 },
    { attacker: "a Piercing attacker that loses", card: "BT1-026", dp: 3000, expected: 0 },
  ])("checks security $expected time(s) for $attacker in a Counter battle", async ({ card, dp, expected }) => {
    const s = setupEngine(
      {
        0: { battleArea: [{ card, as: "attacker", dp }] },
        1: { battleArea: [{ card: "EX12-052", as: "counter", suspended: true }], security },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    await s.ready();
    attack(s, "counter");
    await counterWith(s, "counter");
    await finishAttack(s);

    expect(effectBattles(s)).toBe(1);
    expect(checks(s)).toBe(expected);
    expect(s.state.players[1]!.security).toHaveLength(security.length - expected);
  });

  it.each([{ order: ["attacker", "ally"] }, { order: ["ally", "attacker"] }])(
    "does not check security when the attacker deletes its own ally in battle ($order.0 chosen first)",
    async ({ order }) => {
      const preferred: string[] = [];
      const battlers = {
        attacker: { card: "BT1-026", as: "attacker", dp: 12000 },
        ally: { card: "BT1-009", as: "ally", dp: 1000 },
      };
      const s = setupEngine(
        {
          0: {
            battleArea: order.map((alias) => battlers[alias as keyof typeof battlers]),
            security: ["BT1-009", "BT1-010"],
          },
          1: {
            battleArea: [
              { card: "EX14-059", as: "lilithmon" },
              { card: "BT13-041", as: "barrierTarget", dp: 1000, suspended: true },
            ],
            trash: ["EX14-039"],
            deck: ["BT1-010", "BT1-011", "BT1-012"],
            security,
          },
        },
        { autoAcceptOptional: true, autoSelectCards: true, autoChooseOption: true, preferInstanceIds: preferred },
      );
      preferred.push(s.perm("attacker").permanentId, s.perm("ally").permanentId);
      await s.ready();
      attack(s, "barrierTarget");
      await counterWith(s, "lilithmon");
      await settle(() => s.events.some((event) => event.kind === "barrierPrompt"));
      expect(
        s.engine.applyIntent(1, {
          type: "respondBarrier",
          permanentId: s.perm("barrierTarget").permanentId,
          accept: true,
        }),
      ).toEqual({ ok: true });
      await finishAttack(s);

      expect(effectBattles(s)).toBe(1);
      expect(s.state.players[0]!.battleArea.map((permanent) => permanent.topCard.cardId)).toEqual(["BT1-026"]);
      expect(checks(s)).toBe(0);
    },
  );
});
