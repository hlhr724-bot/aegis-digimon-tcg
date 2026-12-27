import { expect, it } from "vitest";
import { EffectTiming } from "@aegis/shared/schema/enums";
import { advance } from "#api/engine/testkit/advance";
import { setupEngine, settle } from "#api/engine/testkit/harness";
import "#api/cards/index";

it("Lilithmon plays a Lust card, has 2 Digimon battle, then trashes the top security on the deletion", async () => {
  const preferred: string[] = [];
  const s = setupEngine(
    {
      0: {
        battleArea: [{ card: "EX14-059", as: "host" }],
        hand: [{ card: "EX14-052", as: "tooCostly" }],
        trash: [
          { card: "BT1-087", as: "tamer" },
          { card: "BT1-009", as: "offTrait" },
          { card: "EX14-039", as: "tsukaimon" },
        ],
        deck: ["BT1-010", "BT1-011", "BT1-012"],
      },
      1: { battleArea: [{ card: "BT1-013", as: "rival" }], security: ["BT1-009", "BT1-010"] },
    },
    {
      autoSelectCards: true,
      autoAcceptOptional: true,
      autoOrderCards: true,
      autoChooseOption: true,
      preferInstanceIds: preferred,
    },
  );
  preferred.push(s.perm("host").permanentId, s.perm("rival").permanentId);
  await s.ready();
  await advance(s.engine).fire(EffectTiming.OnPlay, s.perm("host"));
  await settle(() => s.state.pendingDecision === undefined && s.state.players[1]!.security.length === 1);
  expect(s.state.players[0]!.battleArea.map((p) => p.topCard.cardId)).toEqual(["EX14-059", "EX14-039"]);
  expect(s.state.players[1]!.battleArea).toHaveLength(0);
  expect(s.state.players[1]!.security).toHaveLength(1);
});

it("Lilithmon ignores Digimon played without an effect", async () => {
  const s = setupEngine(
    {
      0: { battleArea: [{ card: "EX14-059", as: "host" }], hand: [{ card: "BT1-009", as: "plain" }] },
      1: { battleArea: [{ card: "BT1-013", as: "rival" }], security: ["BT1-009"] },
    },
    { autoSelectCards: true, autoAcceptOptional: true, autoChooseOption: true },
  );
  s.state.memory = 10;
  await s.ready();
  expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("plain").instanceId }).ok).toBe(true);
  await settle(() => s.state.pendingDecision === undefined);
  expect(s.state.players[1]!.battleArea).toHaveLength(1);
  expect(s.state.players[1]!.security).toHaveLength(1);
});

it("Lilithmon's Counter plays a Lust card from hand", async () => {
  const s = setupEngine(
    {
      0: {
        battleArea: [{ card: "EX14-059", as: "host" }],
        hand: [{ card: "EX14-039", as: "tsukaimon" }],
        deck: ["BT1-010"],
      },
    },
    { autoSelectCards: true, autoAcceptOptional: true, autoOrderCards: true, autoChooseOption: true },
  );
  await s.ready();
  await advance(s.engine).fire(EffectTiming.OnCounterTiming, s.perm("host"));
  await settle(() => s.state.pendingDecision === undefined);
  expect(s.events.some((event) => event.kind === "cardPlayed")).toBe(true);
  expect(s.state.players[0]!.hand).toHaveLength(0);
});

it.each([true, false])(
  "Lilithmon requires three Lust cards with different levels for Assembly -5 (valid=%s)",
  async (valid) => {
    const materials = valid ? ["EX14-039", "EX14-044", "EX14-052"] : ["EX14-039", "EX14-039", "EX14-052"];
    const s = setupEngine(
      { 0: { hand: [{ card: "EX14-059", as: "mega" }], trash: materials.map((card, i) => ({ card, as: `mat${i}` })) } },
      { autoSelectCards: true, autoAcceptOptional: false, autoOrderCards: true, autoChooseOption: true },
    );
    s.state.memory = 10;
    await s.ready();
    expect(
      s.engine.applyIntent(0, {
        type: "playCard",
        instanceId: s.inst("mega").instanceId,
        assembly: { materialInstanceIds: materials.map((_, i) => s.inst(`mat${i}`).instanceId) },
      }).ok,
    ).toBe(valid);
    await settle(() => s.state.pendingDecision === undefined);
    expect(s.state.memory).toBe(valid ? 3 : 10);
    expect(s.state.players[0]!.battleArea[0]?.stack.length ?? 0).toBe(valid ? 3 : 0);
  },
);

it("Lilithmon asks for its play in one hand and trash dialog even with a single candidate", async () => {
  const s = setupEngine({
    0: {
      battleArea: [{ card: "EX14-059", as: "host" }],
      hand: [{ card: "BT1-011", as: "offTrait" }],
      trash: [{ card: "EX14-044", as: "witchmon" }],
    },
  });
  await s.ready();
  void advance(s.engine).fire(EffectTiming.OnPlay, s.perm("host"));
  await settle(() => s.state.pendingDecision?.kind === "selectCards");
  const selection = s.decisions.at(-1)!.req;
  expect(selection.options).toMatchObject({
    candidateInstanceIds: [s.inst("witchmon").instanceId],
    visibleInstanceIds: [s.inst("offTrait").instanceId, s.inst("witchmon").instanceId],
    sourceZones: ["hand", "trash"],
  });
});

it.each([true, false])(
  "Lilithmon picks both battling Digimon in one cancellable selection (battles=%s)",
  async (battles) => {
    const s = setupEngine({
      0: { battleArea: [{ card: "EX14-059", as: "host" }], hand: [{ card: "EX14-039", as: "tsukaimon" }] },
      1: {
        battleArea: [
          { card: "BT1-013", as: "strong" },
          { card: "BT1-009", as: "weak" },
        ],
      },
    });
    await s.ready();
    void advance(s.engine).fire(EffectTiming.OnPlay, s.perm("host"));
    const answer = async (kind: string, response: object) => {
      await settle(() => s.state.pendingDecision?.kind === kind);
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: s.decisions.at(-1)!.req.decisionId,
        response: { kind, ...response },
      } as never);
    };
    await answer("selectCards", { instanceIds: [s.inst("tsukaimon").instanceId] });
    for (;;) {
      await settle(() => s.state.pendingDecision !== undefined);
      const pending = s.decisions.at(-1)!.req;
      if (pending.kind === "chooseTargets" && pending.options?.min === 2) break;
      const response =
        pending.kind === "optional"
          ? { kind: "optional", accept: pending.promptText.includes("battle") }
          : pending.kind === "orderTriggers"
            ? { kind: "orderTriggers", triggerKeys: pending.options?.triggerKeys ?? [] }
            : { kind: pending.kind, instanceIds: [] };
      s.engine.applyIntent(0, { type: "respondDecision", decisionId: pending.decisionId, response } as never);
      await settle(() => s.state.pendingDecision?.decisionId !== pending.decisionId);
    }
    const battle = s.decisions.at(-1)!.req;
    expect(battle.options).toMatchObject({ min: 2, max: 2, canCancelActivation: true });
    const instanceIds = battles ? [s.perm("strong").permanentId, s.perm("weak").permanentId] : [];
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: battle.decisionId,
        response: { kind: "chooseTargets", instanceIds },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.pendingDecision?.decisionId !== battle.decisionId);
    expect(s.state.players[1]!.battleArea.map((p) => p.topCard.cardId)).toEqual(
      battles ? ["BT1-013"] : ["BT1-013", "BT1-009"],
    );
  },
);
