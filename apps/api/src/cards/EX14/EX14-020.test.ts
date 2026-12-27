import { describe, expect, it } from "vitest";
import { getCardDefinition } from "@aegis/shared/cards/registry";
import { advance } from "#api/engine/testkit/advance";
import { setupEngine, settle } from "#api/engine/testkit/harness";
import { observe } from "#api/engine/testkit/observe";
import "#api/cards/index";

const cardId = "EX14-020";
const chaosMode = "EX14-051";
const larva = "BT18-086";
const lucemonTextTamer = "EX11-067";
const lucemonTextOption = "EX10-071";
const levelSix = "BT1-080";
const levelFive = "BT1-038";
const filler = "BT1-009";

type Setup = ReturnType<typeof setupEngine>;

const mainEffects = (s: Setup) => observe(s.engine).activatableEffects(s.perm("lucemon")) as { effectKey: string }[];

function activateMain(s: Setup) {
  const [main] = mainEffects(s);
  expect(
    s.engine.applyIntent(0, {
      type: "activateEffect",
      sourceInstanceId: s.perm("lucemon").topCard.instanceId,
      effectKey: main!.effectKey,
    }),
  ).toEqual({ ok: true });
}

describe("EX14-020 Lucemon", () => {
  it("matches the printed card", () => {
    expect(getCardDefinition(cardId)).toMatchObject({
      nameEn: "Lucemon",
      level: 3,
      playCost: 10,
      dp: 10000,
      evoCosts: [],
      forms: ["Rookie"],
      attributes: ["Vaccine"],
      types: ["Angel", "Pride"],
      rarity: "R",
    });
  });

  it.each([
    { base: "EX10-004", ok: true },
    { base: "BT1-003", ok: false },
    { base: "BT18-034", ok: false },
  ])("digivolves for 5 only from a level 2 with [Lucemon] in its text ($base: $ok)", async ({ base, ok }) => {
    const s = setupEngine({
      0: { breeding: { card: base, as: "base" }, hand: [{ card: cardId, as: "lucemon" }], deck: [filler] },
    });
    s.state.memory = 6;
    await s.ready();
    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: s.perm("base").permanentId,
        instanceId: s.inst("lucemon").instanceId,
        useAlternateCost: true,
      }).ok,
    ).toBe(ok);
    await settle();
    expect(s.perm("base").topCard.cardId).toBe(ok ? cardId : base);
    expect(s.state.memory).toBe(ok ? 1 : 6);
  });

  it.each([
    { zone: "hand", card: larva, cost: 4 },
    { zone: "trash", card: larva, cost: 4 },
    { zone: "hand", card: lucemonTextTamer, cost: 3 },
  ] as const)("plays $card from the $zone for 2 less, once per turn", async ({ zone, card, cost }) => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: cardId, as: "lucemon" }],
          [zone]: [{ card, as: "played" }, { card: larva, as: "second" }, filler, lucemonTextOption],
        },
      },
      { autoAcceptOptional: true },
    );
    s.state.memory = 8;
    await s.ready();
    activateMain(s);
    await settle(
      () => s.state.pendingDecision?.kind === "selectCards" || s.state.pendingDecision?.kind === "chooseTargets",
    );
    const decision = s.decisions.at(-1)!.req;
    expect([...decision.options!.candidateInstanceIds!].sort()).toEqual(
      [s.inst("played").instanceId, s.inst("second").instanceId].sort(),
    );
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: decision.decisionId,
        response: { kind: decision.kind as "selectCards", instanceIds: [s.inst("played").instanceId] },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.players[0]!.battleArea.length === 2 && s.state.pendingDecision === undefined);
    expect(s.state.players[0]!.battleArea.at(-1)!.topCard.instanceId).toBe(s.inst("played").instanceId);
    expect(s.state.memory).toBe(8 - cost);
    expect(mainEffects(s)).toHaveLength(0);
  });

  it("plays nothing and pays nothing when the Main effect is declined", async () => {
    const s = setupEngine(
      { 0: { battleArea: [{ card: cardId, as: "lucemon" }], hand: [larva] } },
      { autoDeclineOptional: true },
    );
    s.state.memory = 8;
    await s.ready();
    activateMain(s);
    await settle(() => s.state.pendingDecision === undefined);
    expect(s.state.players[0]!.hand).toHaveLength(1);
    expect(s.state.players[0]!.battleArea).toHaveLength(1);
    expect(s.state.memory).toBe(8);
  });

  it.each([
    { sacrifice: levelSix, trash: [chaosMode], placed: true, top: chaosMode },
    { sacrifice: levelSix, trash: [], placed: true, top: cardId },
    { sacrifice: levelFive, trash: [chaosMode], placed: false, top: cardId },
  ])(
    "at end of turn, places $sacrifice on security: $placed, with trash $trash becomes $top",
    async ({ sacrifice, trash, placed, top }) => {
      const s = setupEngine(
        {
          0: {
            battleArea: [
              { card: cardId, as: "lucemon" },
              { card: sacrifice, as: "sacrifice" },
            ],
            trash,
            security: [filler],
          },
        },
        { autoAcceptOptional: true, autoSelectCards: true },
      );
      await s.ready();
      const sacrificeId = s.inst("sacrifice").instanceId;
      const turn = s.engine.runOneTurn();
      await advance(s.engine).waitForMainPhase(0);
      await advance(s.engine).endMainPhaseIfOpen(0);
      await turn;
      expect(s.state.players[0]!.security[0]!.instanceId === sacrificeId).toBe(placed);
      expect(s.state.players[0]!.security).toHaveLength(placed ? 2 : 1);
      expect(s.perm("lucemon").topCard.cardId).toBe(top);
    },
  );
});

describe("EX14-020 Lucemon end of turn digivolution ownership", () => {
  it.each([
    { reason: "only the opponent has one", ownTrash: [], top: cardId },
    { reason: "both players have one", ownTrash: [{ card: chaosMode, as: "ownChaosMode" }], top: chaosMode },
  ])("never takes [Lucemon: Chaos Mode] from the opponent's trash when $reason", async ({ ownTrash, top }) => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: cardId, as: "lucemon" },
            { card: levelSix, as: "sacrifice" },
          ],
          trash: ownTrash,
          security: [filler],
        },
        1: { trash: [{ card: chaosMode, as: "opponentChaosMode" }] },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    await s.ready();
    const turn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);
    await advance(s.engine).endMainPhaseIfOpen(0);
    await turn;
    expect(s.perm("lucemon").topCard.cardId).toBe(top);
    expect(s.state.players[1]!.trash.map((card) => card.instanceId)).toEqual([s.inst("opponentChaosMode").instanceId]);
    const offered = s.decisions.flatMap(({ req }) => req.options?.candidateInstanceIds ?? []);
    expect(offered).not.toContain(s.inst("opponentChaosMode").instanceId);
  });
});

describe("EX14-020 Lucemon inherited effect", () => {
  async function removeHost(options: {
    host: string;
    security: number;
    effectSeat: 0 | 1;
    accept: boolean;
    times?: number;
    under?: string[];
  }) {
    const security = Array.from({ length: options.security }, (_, index) => ({ card: filler, as: `security${index}` }));
    const s = setupEngine(
      { 0: { battleArea: [{ card: options.host, as: "host", under: [...(options.under ?? []), cardId] }], security } },
      options.accept
        ? { autoAcceptOptional: true, autoSelectCards: true, autoChooseOption: true }
        : { autoDeclineOptional: true },
    );
    await s.ready();
    const { permanentId } = s.perm("host");
    for (let count = 0; count < (options.times ?? 1); count += 1) {
      advance(s.engine).verb.enterEffectResolution(options.effectSeat, ["Digimon"]);
      await advance(s.engine).verb.deletePermanent([permanentId], "byEffect");
      advance(s.engine).verb.leaveEffectResolution();
      await settle(() => s.state.pendingDecision === undefined);
    }
    return s;
  }

  it("trashes the bottom security card to keep a host with [Lucemon] in its text", async () => {
    const s = await removeHost({ host: chaosMode, security: 3, effectSeat: 1, accept: true });
    expect(s.state.players[0]!.battleArea).toHaveLength(1);
    expect(s.state.players[0]!.security.map((card) => card.instanceId)).toEqual([
      s.inst("security0").instanceId,
      s.inst("security1").instanceId,
    ]);
    expect(s.state.players[0]!.trash.map((card) => card.instanceId)).toEqual([s.inst("security2").instanceId]);
  });

  it.each([
    {
      reason: "the host has no [Lucemon] text",
      host: levelFive,
      security: 3,
      effectSeat: 1 as const,
      accept: true,
      left: 3,
    },
    {
      reason: "[Lucemon] appears only in the inherited text of its digivolution cards",
      host: "BT23-102",
      under: ["EX10-004", chaosMode],
      security: 3,
      effectSeat: 1 as const,
      accept: true,
      left: 3,
    },
    {
      reason: "your own effect removes it",
      host: chaosMode,
      security: 3,
      effectSeat: 0 as const,
      accept: true,
      left: 3,
    },
    { reason: "you have no security", host: chaosMode, security: 0, effectSeat: 1 as const, accept: true, left: 0 },
    { reason: "you decline", host: chaosMode, security: 3, effectSeat: 1 as const, accept: false, left: 3 },
    {
      reason: "it already saved the host this turn",
      host: chaosMode,
      security: 3,
      effectSeat: 1 as const,
      accept: true,
      times: 2,
      left: 2,
    },
  ])("does not keep the host when $reason", async ({ left, ...options }) => {
    const s = await removeHost(options);
    expect(s.state.players[0]!.battleArea).toHaveLength(0);
    expect(s.state.players[0]!.security.map((card) => card.instanceId)).toEqual(
      Array.from({ length: left }, (_, index) => s.inst(`security${index}`).instanceId),
    );
  });
});
