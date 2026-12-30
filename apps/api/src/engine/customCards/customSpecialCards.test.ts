import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CardColor, CardKind } from "@aegis/shared/schema/enums";
import { advance } from "#api/engine/testkit/advance";
import { buildCustomPayload } from "#api/engine/testkit/buildCustomPayload";
import { assertNoLoudGap, settle, setupEngine } from "#api/engine/testkit/harness";
import { loadCustomPayload } from "#api/engine/testkit/loadCustomPayload";
import "#api/cards/index";

const RED_LEVEL_FOUR = "BT14-012";
const RED_LEVEL_THREE = "BT1-010";
const RED_EGG = "BT1-001";
const redLowLevelCosts = [2, 3].map((level) => ({ color: CardColor.Red, level, memoryCost: 1 }));
const payload = buildCustomPayload({
  cards: [
    {
      facts: {
        name: "Tidal Knight",
        colors: [CardColor.Red, CardColor.Blue, CardColor.Green],
        level: 5,
        overflowMemory: 3,
        evoCosts: [{ color: CardColor.Red, level: 4, memoryCost: 3 }],
        effectText: "[Hand] [Counter] ＜Blast Digivolve＞",
      },
      effects: [{ trigger: "Counter", isFromHand: true, keywords: [{ keyword: "BlastDigivolve" }], actions: [] }],
    },
    { facts: { name: "Shapeless", level: undefined, evoCosts: [] } },
    { facts: { name: "Shapeless Core", kind: CardKind.DigiEgg, level: undefined } },
    { facts: { name: "Shaped", level: 4, evoCosts: redLowLevelCosts } },
    { facts: { name: "Tidal Squire", level: 4, overflowMemory: 2 } },
  ],
});
const [aceId, shapelessId, shapelessEggId, shapedId, lowAceId] = payload.cards.map(
  ({ definition }) => definition.cardId,
);
let release: () => void;

beforeEach(() => {
  ({ release } = loadCustomPayload(payload));
});

afterEach(() => release());

describe("custom ACE Digimon", () => {
  it("blast digivolves for free and costs its owner the overflow when it leaves the field", async () => {
    const setup = setupEngine(
      {
        0: {
          battleArea: [{ card: RED_LEVEL_FOUR, as: "base" }],
          hand: [{ card: aceId!, as: "ace" }],
          deck: ["BT1-009"],
          security: ["BT1-085"],
        },
        1: { battleArea: [{ card: "BT1-020", as: "attacker", dp: 1000 }] },
      },
      { autoSelectCards: true },
    );
    setup.state.turnSeat = 1;
    setup.state.memory = 0;
    const attackerPermanentId = setup.perm("attacker").permanentId;
    expect(setup.engine.applyIntent(1, { type: "attack", attackerPermanentId, target: { kind: "player" } })).toEqual({
      ok: true,
    });
    await settle(() => setup.events.some((event) => event.kind === "counterWindowOpened"));
    const counter = setup.events
      .flatMap((event) => (event.kind === "counterWindowOpened" ? event.eligibleCounters : []))
      .find(({ instanceId }) => instanceId === setup.inst("ace").instanceId);
    expect(
      setup.engine.applyIntent(0, {
        type: "respondCounter",
        sourceInstanceId: setup.inst("ace").instanceId,
        effectKey: counter?.effectKey ?? "",
      }),
    ).toEqual({ ok: true });
    await settle(() => setup.perm("base").topCard.cardId === aceId);
    expect(setup.state.memory).toBe(0);

    setup.state.turnSeat = 0;
    expect(await advance(setup.engine).verb.deletePermanent([setup.perm("base").permanentId], "byEffect")).toBe(1);
    expect(setup.state.memory).toBe(-3);
    assertNoLoudGap(setup);
  });

  it("costs its owner the overflow that the author chose for a level 4 Digimon", async () => {
    const setup = setupEngine({ 0: { battleArea: [{ card: lowAceId!, as: "ace" }] }, 1: {} });
    setup.state.turnSeat = 0;
    setup.state.memory = 0;
    expect(await advance(setup.engine).verb.deletePermanent([setup.perm("ace").permanentId], "byEffect")).toBe(1);
    expect(setup.state.memory).toBe(-2);
  });

  it("costs its owner the overflow when it leaves from under a card", async () => {
    const setup = setupEngine({
      0: { battleArea: [{ card: "BT1-025", as: "host", under: [{ card: aceId!, as: "ace" }] }] },
      1: {},
    });
    setup.state.turnSeat = 0;
    setup.state.memory = 0;
    await advance(setup.engine).verb.trash([setup.inst("ace").instanceId]);
    expect(setup.state.players[0]!.trash.map(({ cardId }) => cardId)).toEqual([aceId]);
    expect(setup.state.memory).toBe(-3);
  });
});

describe("custom cards without a level", () => {
  const digivolveInBreeding = (baseId: string) => {
    const setup = setupEngine({
      0: { breeding: { card: baseId, as: "base" }, hand: [{ card: shapedId!, as: "shaped" }], deck: ["BT1-009"] },
      1: {},
    });
    setup.state.memory = 5;
    const { permanentId } = setup.perm("base");
    const { instanceId } = setup.inst("shaped");
    return setup.engine.applyIntent(0, { type: "digivolve", permanentId, instanceId }).ok;
  };

  it.each([
    ["Digimon", RED_LEVEL_THREE, shapelessId!],
    ["Digi-Egg", RED_EGG, shapelessEggId!],
  ])("refuse a digivolution that asks for the level of a %s", (_kind, leveledId, levellessId) => {
    expect(digivolveInBreeding(leveledId)).toBe(true);
    expect(digivolveInBreeding(levellessId)).toBe(false);
  });

  it("are played for their play cost", async () => {
    const setup = setupEngine({ 0: { hand: [{ card: shapelessId!, as: "shapeless" }] }, 1: {} });
    setup.state.memory = 5;
    const { instanceId } = setup.inst("shapeless");
    expect(setup.engine.applyIntent(0, { type: "playCard", instanceId })).toEqual({ ok: true });
    await settle(() => setup.state.players[0]!.battleArea.length === 1);
    expect(setup.state.memory).toBe(2);
    expect(setup.state.players[0]!.battleArea[0]?.currentDP).toBe(3000);
  });
});
