import { expect, it } from "vitest";
import { advance } from "#api/engine/testkit/advance";
import { type SetupEngineOptions, setupEngine, settle } from "#api/engine/testkit/harness";
import "#api/cards/index";

const tamer = "BT1-085";
const digimon = "BT1-009";
const evil = "BT2-067";

type Engine = ReturnType<typeof setupEngine>;

async function activateFeresmon(
  trigger: "digivolve" | "deletion",
  opponentHand: string[],
  options: SetupEngineOptions = { autoAcceptOptional: true },
) {
  const s = setupEngine(
    {
      0: {
        battleArea: [trigger === "digivolve" ? { card: "EX14-045", as: "host" } : { card: "EX14-049", as: "host" }],
        hand: [...(trigger === "digivolve" ? [{ card: "EX14-049", as: "feresmon" }] : []), { card: tamer, as: "cost" }],
        deck: Array<string>(6).fill(tamer),
      },
      1: { hand: opponentHand, security: [{ card: "BT1-013", as: "top" }, "BT1-014"] },
    },
    options,
  );
  s.state.memory = 5;
  await s.ready();
  if (trigger === "deletion") {
    void advance(s.engine).verb.deletePermanent([s.perm("host").permanentId], "byEffect");
    return s;
  }
  expect(
    s.engine.applyIntent(0, {
      type: "digivolve",
      permanentId: s.perm("host").permanentId,
      instanceId: s.inst("feresmon").instanceId,
    }),
  ).toEqual({ ok: true });
  if (options.autoAcceptOptional) {
    await settle(() => s.state.pendingDecision?.kind === "selectCards");
    s.engine.applyIntent(0, {
      type: "respondDecision",
      decisionId: s.state.pendingDecision!.decisionId,
      response: { kind: "selectCards", instanceIds: [s.inst("cost").instanceId] },
    });
  }
  return s;
}

async function answerOpponent(s: Engine, instanceIds: string[]) {
  await settle(() => s.state.pendingDecision?.seat === 1);
  expect(
    s.engine.applyIntent(1, {
      type: "respondDecision",
      decisionId: s.state.pendingDecision!.decisionId,
      response: { kind: "selectCards", instanceIds },
    }),
  ).toEqual({ ok: true });
}

const triggers = ["digivolve", "deletion"] as const;

it.each(triggers)(
  "Feresmon on %s keeps the security stack when the opponent trashes a Digimon card",
  async (trigger) => {
    const s = await activateFeresmon(trigger, [tamer, digimon]);
    const opponent = s.state.players[1]!;
    await settle(() => s.state.pendingDecision?.seat === 1);
    const digimonId = opponent.hand[1]!.instanceId;
    expect(JSON.parse(s.state.pendingDecision!.payloadJson)).toMatchObject({
      candidateInstanceIds: [digimonId],
      min: 0,
    });
    await answerOpponent(s, [digimonId]);
    await settle(() => s.state.pendingDecision === undefined && opponent.trash.length === 1);
    expect(opponent.trash.map(({ cardId }) => cardId)).toEqual([digimon]);
    expect(opponent.security).toHaveLength(2);
    expect(s.state.players[0]!.trash.map(({ instanceId }) => instanceId)).toContain(s.inst("cost").instanceId);
  },
);

it.each(triggers)("Feresmon on %s moves their top security card to the hand when they refuse", async (trigger) => {
  const s = await activateFeresmon(trigger, [digimon]);
  const opponent = s.state.players[1]!;
  await answerOpponent(s, []);
  await settle(() => opponent.hand.length === 2);
  expect(opponent.hand.map(({ instanceId }) => instanceId)).toContain(s.inst("top").instanceId);
  expect(opponent.security.map(({ cardId }) => cardId)).toEqual(["BT1-014"]);
  expect(opponent.trash).toHaveLength(0);
});

it.each(triggers)("Feresmon on %s takes the security card when they have no Digimon card", async (trigger) => {
  const s = await activateFeresmon(trigger, [tamer]);
  await settle(() => s.state.players[1]!.hand.length === 2);
  expect(s.decisions.filter(({ seat }) => seat === 1)).toHaveLength(0);
  expect(s.state.players[1]!.security).toHaveLength(1);
});

it.each(triggers)("Feresmon on %s does nothing when its controller refuses the cost", async (trigger) => {
  const s = await activateFeresmon(trigger, [digimon], { autoDeclineOptional: true });
  await settle(() => s.decisions.length > 0 && s.state.pendingDecision === undefined);
  expect(s.decisions.filter(({ seat }) => seat === 1)).toHaveLength(0);
  expect(s.state.players[1]!.hand).toHaveLength(1);
  expect(s.state.players[1]!.security).toHaveLength(2);
  expect(s.state.players[0]!.hand.map(({ instanceId }) => instanceId)).toContain(s.inst("cost").instanceId);
});

async function setupRevival(trash: string[], options: SetupEngineOptions) {
  const s = setupEngine(
    {
      0: { battleArea: ["EX14-049"], hand: [{ card: digimon, as: "own" }], trash },
      1: {
        hand: [
          { card: digimon, as: "first" },
          { card: digimon, as: "second" },
        ],
      },
    },
    options,
  );
  await s.ready();
  const field = () => s.state.players[0]!.battleArea.map(({ topCard }) => topCard.cardId);
  return { s, field };
}

it("Feresmon offers only level 4 or lower Evil, Wizard or Greed Digimon cards from the trash", async () => {
  const eligible = [evil, "BT6-074", "EX14-038"];
  const ineligible = ["BT12-079", "BT3-081", "BT1-064", "EX1-058", "BT1-009"];
  const { s, field } = await setupRevival([...ineligible, ...eligible], { autoAcceptOptional: true });
  const memory = s.state.memory;
  const resolution = advance(s.engine).verb.trash([s.inst("first").instanceId]);
  await settle(() => s.state.pendingDecision !== undefined);
  const { decisionId, payloadJson } = s.state.pendingDecision!;
  const trash = s.state.players[0]!.trash;
  const offered: string[] = JSON.parse(payloadJson).candidateInstanceIds;
  expect(offered.map((id) => trash.find(({ instanceId }) => instanceId === id)?.cardId).sort()).toEqual(
    eligible.sort(),
  );
  const evilId = trash.find(({ cardId }) => cardId === evil)!.instanceId;
  s.engine.applyIntent(0, {
    type: "respondDecision",
    decisionId,
    response: { kind: "selectCards", instanceIds: [evilId] },
  });
  await resolution;
  expect(field()).toEqual(["EX14-049", evil]);
  expect(s.state.memory).toBe(memory);
});

it("Feresmon revives once per turn and only for opposing discards", async () => {
  const { s, field } = await setupRevival([evil, evil], { autoAcceptOptional: true, autoSelectCards: true });
  await advance(s.engine).verb.trash([s.inst("own").instanceId]);
  expect(field()).toEqual(["EX14-049"]);
  await advance(s.engine).verb.trash([s.inst("first").instanceId]);
  expect(field()).toEqual(["EX14-049", evil]);
  await advance(s.engine).verb.trash([s.inst("second").instanceId]);
  expect(field()).toEqual(["EX14-049", evil]);
});

it("Feresmon may leave the trash alone", async () => {
  const { s, field } = await setupRevival([evil], { autoDeclineOptional: true });
  await advance(s.engine).verb.trash([s.inst("first").instanceId]);
  expect(field()).toEqual(["EX14-049"]);
  expect(s.state.players[0]!.trash).toHaveLength(1);
});

it.each([true, false])(
  "Feresmon's inherited attack effect resolves once per turn (opponent trashes=%s)",
  async (trashes) => {
    const s = setupEngine({
      0: { battleArea: [{ card: "BT1-020", as: "host", under: ["EX14-049"] }] },
      1: { hand: [tamer, digimon], security: [{ card: "BT1-013", as: "top" }, "BT1-013", "BT1-013"] },
    });
    await s.ready();
    const opponent = s.state.players[1]!;
    const attack = () =>
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("host").permanentId,
        target: { kind: "player" },
      });
    const handIds = opponent.hand.map(({ instanceId }) => instanceId);
    expect(attack()).toEqual({ ok: true });
    await settle(() => s.state.pendingDecision?.seat === 1);
    expect(JSON.parse(s.state.pendingDecision!.payloadJson)).toMatchObject({ candidateInstanceIds: handIds, min: 0 });
    await answerOpponent(s, trashes ? handIds.slice(0, 1) : []);
    await settle(() => opponent.security.length === (trashes ? 2 : 1));
    expect(opponent.hand).toHaveLength(trashes ? 1 : 3);
    expect(opponent.hand.some(({ instanceId }) => instanceId === s.inst("top").instanceId)).toBe(!trashes);

    await advance(s.engine).verb.unsuspend([s.perm("host").permanentId]);
    const askedBefore = s.decisions.filter(({ seat }) => seat === 1).length;
    expect(attack()).toEqual({ ok: true });
    await settle(() => opponent.security.length === (trashes ? 1 : 0));
    expect(s.decisions.filter(({ seat }) => seat === 1)).toHaveLength(askedBefore);
    expect(opponent.hand).toHaveLength(trashes ? 1 : 3);
  },
);
