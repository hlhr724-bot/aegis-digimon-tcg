import { afterEach, beforeEach, expect, it } from "vitest";
import { CardColor, Phase } from "@aegis/shared/schema/enums";
import { enumerateMainPhaseCandidates } from "#api/bot/candidates";
import { buildBotView } from "#api/bot/view";
import type { ScenarioFixture } from "#api/engine/scenario/types";
import { buildCustomPayload } from "#api/engine/testkit/buildCustomPayload";
import { settle } from "#api/engine/testkit/harness";
import { loadCustomPayload } from "#api/engine/testkit/loadCustomPayload";
import { setupScenario } from "#api/engine/testkit/scenario";
import "#api/cards/index";

const RED_DIGIMON = "BT1-010";
const BLUE_DIGIMON = "ST2-03";
const createDraw = (trigger: string, amount: number) => ({
  trigger,
  actions: [{ kind: "Draw", controller: "mine", amount }],
});
const payload = buildCustomPayload({
  cards: [
    {
      facts: {
        name: "Tidal Dragon",
        colors: [CardColor.Red, CardColor.Blue],
        level: 4,
        playCost: 2,
        dp: 5000,
        evoCosts: [{ color: CardColor.Red, level: 3, memoryCost: 1 }],
        effectText: "[On Play] ＜Draw 4＞.\n[When Digivolving] ＜Draw 3＞.",
        optionName: "Tidal Crash",
        optionEffectText: "[Main] ＜Draw 1＞.",
        optionColors: [CardColor.Blue],
      },
      effects: [createDraw("OnPlay", 4), createDraw("WhenDigivolving", 3), createDraw("Main", 1)],
    },
  ],
});
const dualId = payload.cards[0]!.definition.cardId;
let release: () => void;

beforeEach(() => {
  ({ release } = loadCustomPayload(payload));
});

afterEach(() => release());

async function openMainPhase(battleArea: string[]) {
  const fixture: ScenarioFixture = {
    name: "custom-dual-card",
    board: {
      0: {
        battleArea: battleArea.map((card) => ({ card, as: card })),
        hand: [{ card: dualId, as: "dual" }],
        deck: Array<string>(10).fill("BT1-009"),
        security: ["BT1-009"],
      },
      1: { deck: ["BT1-009"], security: ["BT1-009"] },
    },
    memory: 5,
    turnSeat: 0,
    turnCount: 3,
    isFirstPlayersFirstTurn: false,
  };
  const setup = setupScenario(fixture, { autoAcceptOptional: true, autoSelectCards: true, autoChooseOption: true });
  setup.state.phase = Phase.Main;
  await setup.ready();
  const player = setup.state.players[0]!;
  const use = (useAs: "digimon" | "option") =>
    setup.engine.applyIntent(0, { type: "playCard", instanceId: setup.inst("dual").instanceId, useAs });
  return { setup, player, use };
}

it("uses the Option side with its own colors and only its Main effect, then goes to the trash", async () => {
  const { setup, player, use } = await openMainPhase([BLUE_DIGIMON]);
  expect(use("option")).toEqual({ ok: true });
  await settle(() => player.trash.length === 1 && setup.state.pendingDecision === undefined);
  expect(player.trash.map(({ cardId }) => cardId)).toEqual([dualId]);
  expect(player.hand).toHaveLength(1);
  expect(player.battleArea).toHaveLength(1);
  expect(setup.state.memory).toBe(3);
});

it("does not count a color that only the Digimon side has as the Option color", async () => {
  const { player, use } = await openMainPhase([RED_DIGIMON]);
  expect(use("option").ok).toBe(false);
  expect(player.hand.map(({ cardId }) => cardId)).toEqual([dualId]);
});

it("digivolves into the Digimon side without its Option effect", async () => {
  const { setup, player } = await openMainPhase([RED_DIGIMON]);
  const { permanentId } = setup.perm(RED_DIGIMON);
  const { instanceId } = setup.inst("dual");
  expect(setup.engine.applyIntent(0, { type: "digivolve", permanentId, instanceId })).toEqual({ ok: true });
  await settle(() => player.deck.length === 6 && setup.state.pendingDecision === undefined);
  expect(setup.perm(RED_DIGIMON).topCard.cardId).toBe(dualId);
  expect(setup.perm(RED_DIGIMON).currentDP).toBe(5000);
  expect(player.hand).toHaveLength(4);
  expect(setup.state.memory).toBe(4);
});

it("may digivolve for free after its Option use, like an official Dual Card", async () => {
  const { setup, player, use } = await openMainPhase([RED_DIGIMON, BLUE_DIGIMON]);
  expect(use("option")).toEqual({ ok: true });
  await settle(() => setup.perm(RED_DIGIMON).topCard.cardId === dualId && setup.state.pendingDecision === undefined);
  expect(player.trash).toHaveLength(0);
  expect(setup.state.memory).toBe(3);
});

it("refuses to play the Digimon side from hand, like an official Dual Card", async () => {
  const { player, use } = await openMainPhase([BLUE_DIGIMON]);
  expect(use("digimon").ok).toBe(false);
  expect(player.battleArea).toHaveLength(1);
});

it("offers the Option use and the digivolution as separate actions", async () => {
  const { setup } = await openMainPhase([RED_DIGIMON, BLUE_DIGIMON]);
  const actions = enumerateMainPhaseCandidates(buildBotView(setup.state, 0)!).filter(
    ({ definition }) => definition?.cardId === dualId,
  );
  expect(actions.map(({ kind }) => kind).sort()).toEqual(["digivolve", "playOption"]);
});
