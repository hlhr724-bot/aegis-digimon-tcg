import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { CardColor, CardKind } from "@aegis/shared/schema/enums";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { readKeywordLine } from "#api/customCards/suggestion/readKeywordLine";
import { readRequirementLine } from "#api/customCards/suggestion/readRequirementLine";
import { readRuleLine } from "#api/customCards/suggestion/readRuleLine";
import { advance } from "#api/engine/testkit/advance";
import { buildCustomPayload } from "#api/engine/testkit/buildCustomPayload";
import { assertNoLoudGap, settle, setupEngine } from "#api/engine/testkit/harness";
import { loadCustomPayload } from "#api/engine/testkit/loadCustomPayload";
import "#api/cards/index";

const { Red, Blue, Black } = CardColor;
const answers = { autoAcceptOptional: true, autoSelectCards: true };
const cards = {
  tideling: { name: "Tideling" },
  tidelingX: { name: "Tideling X" },
  tideAlias: { name: "Current", effectText: "[Rule] Name: Also treated as [Tideling]." },
  tideKeeper: { name: "Tide Keeper", kind: CardKind.Tamer, level: undefined, dp: undefined },
  redFour: { name: "Red Four", level: 4, types: ["Tidal Court"] },
  blueFour: { name: "Blue Four", level: 4, colors: [Blue] },
  courtRule: { name: "Court Rule", effectText: "[Rule] Trait: Has the [Tidal Court] type." },
  blackThree: { name: "Black Three", colors: [Black] },
  digivolves: { name: "Tidelord", level: 5, effectText: "[Digivolve] [Tideling]: Cost 2" },
  bursts: {
    name: "Tidelord Burst",
    level: 7,
    effectText: "[Burst Digivolve] [Tideling]: Cost 0 by returning 1 [Tide Keeper] to hand",
  },
  dnaDigivolves: { name: "Tide Union", level: 5, effectText: "[DNA Digivolve] Red Lv.4 + Blue Lv.4: Cost 0" },
  appFuses: { name: "Tide Fusion", level: 5, effectText: "[App Fusion] [Tideling] & [Red Four]: Cost 0" },
  digiXroses: { name: "Tide Xros", level: 5, playCost: 8, effectText: "[DigiXros -2] [Tideling] x [Red Four]" },
  assembles: { name: "Tide Assembly", level: 5, playCost: 8, effectText: "[Assembly -4] 2 [Tidal Court] trait cards" },
  decodes: { name: "Tide Decoder", level: 5, effectText: "＜Decode (Blue Lv.4)＞" },
  partitions: { name: "Tide Divider", level: 5, effectText: "＜Partition (Red Lv.4 & Blue Lv.4)＞" },
  decoys: { name: "Tide Decoy", level: 5, effectText: "＜Decoy (Black)＞" },
  digisorbs: {
    name: "Tide Drinker",
    level: 4,
    evoCosts: [{ color: Red, level: 3, memoryCost: 3 }],
    effectText: "＜Digisorption -2＞",
  },
} satisfies Record<string, Partial<CustomCardFacts>>;
const payload = buildPrintedPayload(Object.values(cards));
let release: () => void;

function buildPrintedPayload(printedCards: readonly Partial<CustomCardFacts>[]) {
  const scripts = printedCards.map(({ effectText: text }) =>
    text === undefined
      ? undefined
      : (readKeywordLine({ text, isInherited: false }) ?? readRequirementLine(text) ?? readRuleLine(text)),
  );
  const built = buildCustomPayload({
    cards: printedCards.map((facts, index) => ({ facts, effects: scripts[index]?.effects })),
  });
  return {
    ...built,
    cards: built.cards.map((card, index) => ({
      ...card,
      compiled: card.compiled && { ...card.compiled, ...scripts[index] },
    })),
  };
}

function getId(key: keyof typeof cards): string {
  return payload.cards[Object.keys(cards).indexOf(key)]!.definition.cardId;
}

beforeEach(() => {
  ({ release } = loadCustomPayload(payload));
});

afterEach(() => release());

describe("custom cards that digivolve by a printed requirement line", () => {
  function setupDigivolution({ base, result }: { base: keyof typeof cards; result: keyof typeof cards }) {
    const setup = setupEngine(
      {
        0: {
          battleArea: [
            { card: getId(base), as: "base" },
            { card: getId("tideKeeper"), as: "tamer" },
          ],
          hand: [{ card: getId(result), as: "result" }],
          deck: ["BT1-009"],
        },
        1: {},
      },
      answers,
    );
    setup.state.memory = 5;
    const digivolve = () =>
      setup.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: setup.perm("base").permanentId,
        instanceId: setup.inst("result").instanceId,
        alternateRequirementIndex: 0,
      }).ok;
    return { setup, digivolve };
  }

  it.each(["tideling", "tideAlias"] as const)("digivolve from another custom card by name: %s", async (base) => {
    const { setup, digivolve } = setupDigivolution({ base, result: "digivolves" });
    await setup.ready();
    expect(digivolve()).toBe(true);
    await settle(() => setup.perm("base").topCard.cardId === getId("digivolves"));
    expect(setup.perm("base").topCard.cardId).toBe(getId("digivolves"));
    expect(setup.state.memory).toBe(3);
    assertNoLoudGap(setup);
  });

  it("refuse a card with a longer name", () => {
    expect(setupDigivolution({ base: "tidelingX", result: "digivolves" }).digivolve()).toBe(false);
  });

  it("burst digivolve by returning the named Tamer to the hand", async () => {
    const { setup, digivolve } = setupDigivolution({ base: "tideling", result: "bursts" });
    expect(digivolve()).toBe(true);
    await settle(() => setup.perm("base").topCard.cardId === getId("bursts"));
    expect(setup.perm("base").topCard.cardId).toBe(getId("bursts"));
    expect(setup.state.memory).toBe(5);
    expect(setup.state.players[0]!.hand.map(({ cardId }) => cardId)).toContain(getId("tideKeeper"));
    expect(setup.state.players[0]!.battleArea).toHaveLength(1);
  });

  it.each([
    ["blueFour", true],
    ["blackThree", false],
  ] as const)("DNA digivolve from a red level 4 and %s: %s", async (second, isAllowed) => {
    const setup = setupEngine(
      {
        0: {
          battleArea: [
            { card: getId("redFour"), as: "first" },
            { card: getId(second), as: "second" },
          ],
          hand: [{ card: getId("dnaDigivolves"), as: "result" }],
          deck: ["BT1-009"],
        },
        1: {},
      },
      answers,
    );
    const { ok } = setup.engine.applyIntent(0, {
      type: "dnaDigivolve",
      instanceId: setup.inst("result").instanceId,
      materialPermanentIds: [setup.perm("first").permanentId, setup.perm("second").permanentId],
    });
    expect(ok).toBe(isAllowed);
    const { battleArea } = setup.state.players[0]!;
    await settle(() => battleArea.length === 1 || !isAllowed);
    expect(battleArea.map(({ topCard }) => topCard.cardId)).toEqual(
      isAllowed ? [getId("dnaDigivolves")] : [getId("redFour"), getId(second)],
    );
  });

  it("App Fuse a Digimon with its linked card", async () => {
    const setup = setupEngine(
      {
        0: {
          battleArea: [{ card: getId("tideling"), as: "host", linked: [{ card: getId("redFour"), as: "link" }] }],
          hand: [{ card: getId("appFuses"), as: "result" }],
          deck: ["BT1-009"],
        },
        1: {},
      },
      answers,
    );
    await setup.ready();
    expect(
      setup.engine.applyIntent(0, {
        type: "appFusion",
        permanentId: setup.perm("host").permanentId,
        instanceId: setup.inst("result").instanceId,
        linkedInstanceId: setup.inst("link").instanceId,
      }),
    ).toEqual({ ok: true });
    await settle(() => setup.perm("host").topCard.cardId === getId("appFuses"));
    expect(setup.perm("host").topCard.cardId).toBe(getId("appFuses"));
    expect(setup.perm("host").stack.map(({ cardId }) => cardId)).toEqual([getId("tideling"), getId("redFour")]);
    assertNoLoudGap(setup);
  });
});

describe("custom cards that are played with materials", () => {
  it.each([
    ["tideling", true],
    ["tidelingX", false],
  ] as const)("DigiXros with %s: %s", async (first, isAllowed) => {
    const setup = setupEngine(
      {
        0: {
          hand: [
            { card: getId("digiXroses"), as: "played" },
            { card: getId(first), as: "first" },
            { card: getId("redFour"), as: "second" },
          ],
        },
        1: {},
      },
      answers,
    );
    setup.state.memory = 5;
    await setup.ready();
    const { ok } = setup.engine.applyIntent(0, {
      type: "playCard",
      instanceId: setup.inst("played").instanceId,
      digiXros: { materialInstanceIds: [setup.inst("first").instanceId, setup.inst("second").instanceId] },
    });
    expect(ok).toBe(isAllowed);
    const { battleArea } = setup.state.players[0]!;
    await settle(() => battleArea.length === 1 || !isAllowed);
    expect(battleArea).toHaveLength(isAllowed ? 1 : 0);
    expect(setup.state.memory).toBe(isAllowed ? 1 : 5);
  });

  it.each([
    ["courtRule", true],
    ["blueFour", false],
  ] as const)("Assemble from the trash with %s: %s", async (second, isAllowed) => {
    const setup = setupEngine(
      {
        0: {
          hand: [{ card: getId("assembles"), as: "played" }],
          trash: [
            { card: getId("redFour"), as: "first" },
            { card: getId(second), as: "second" },
          ],
        },
        1: {},
      },
      answers,
    );
    setup.state.memory = 5;
    await setup.ready();
    const { ok } = setup.engine.applyIntent(0, {
      type: "playCard",
      instanceId: setup.inst("played").instanceId,
      assembly: { materialInstanceIds: [setup.inst("first").instanceId, setup.inst("second").instanceId] },
    });
    expect(ok).toBe(isAllowed);
    const { battleArea, trash } = setup.state.players[0]!;
    await settle(() => battleArea.length === 1 || !isAllowed);
    expect(battleArea.map(({ stack }) => stack.length)).toEqual(isAllowed ? [2] : []);
    expect(trash).toHaveLength(isAllowed ? 0 : 2);
    expect(setup.state.memory).toBe(isAllowed ? 1 : 5);
  });
});

describe("custom cards with a printed keyword that needs a specifier", () => {
  async function deleteByOpponent({ holder, under }: { holder: keyof typeof cards; under: (keyof typeof cards)[] }) {
    const setup = setupEngine(
      { 0: { battleArea: [{ card: getId(holder), as: "holder", under: under.map(getId) }] }, 1: {} },
      answers,
    );
    await setup.ready();
    setup.state.turnSeat = 1;
    expect(await advance(setup.engine).verb.deletePermanent([setup.perm("holder").permanentId], "byEffect")).toBe(1);
    const { battleArea } = setup.state.players[0]!;
    await settle(() => battleArea.length > 0);
    assertNoLoudGap(setup);
    return battleArea.map(({ topCard }) => topCard.cardId).sort();
  }

  it("Decode plays only the specified digivolution card", async () => {
    expect(await deleteByOpponent({ holder: "decodes", under: ["redFour", "blueFour"] })).toEqual([getId("blueFour")]);
  });

  it("Partition plays one of each specified digivolution card", async () => {
    const played = await deleteByOpponent({ holder: "partitions", under: ["tideling", "redFour", "blueFour"] });
    expect(played).toEqual([getId("redFour"), getId("blueFour")].sort());
  });

  it.each([
    ["blackThree", "decoys"],
    ["blueFour", "blueFour"],
  ] as const)("Decoy for %s deletes %s", async (target, deleted) => {
    const setup = setupEngine(
      {
        0: {
          battleArea: [
            { card: getId("decoys"), as: "holder" },
            { card: getId(target), as: "target" },
          ],
        },
        1: {},
      },
      answers,
    );
    await setup.ready();
    setup.state.turnSeat = 1;
    await advance(setup.engine).verb.deletePermanent([setup.perm("target").permanentId], "byEffect");
    expect(setup.state.players[0]!.trash.map(({ cardId }) => cardId)).toEqual([getId(deleted)]);
  });

  it("Digisorption suspends a Digimon to digivolve for less", async () => {
    const setup = setupEngine(
      {
        0: {
          battleArea: [{ card: getId("tideling"), as: "base" }, { card: getId("redFour") }],
          hand: [{ card: getId("digisorbs"), as: "result" }],
        },
        1: {},
      },
      answers,
    );
    setup.state.memory = 5;
    await setup.ready();
    expect(
      setup.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: setup.perm("base").permanentId,
        instanceId: setup.inst("result").instanceId,
      }),
    ).toEqual({ ok: true });
    await settle(() => setup.state.memory === 4);
    expect(setup.perm("base").topCard.cardId).toBe(getId("digisorbs"));
    expect(setup.state.memory).toBe(4);
    expect(setup.state.players[0]!.battleArea.filter(({ isSuspended }) => isSuspended)).toHaveLength(1);
  });
});
