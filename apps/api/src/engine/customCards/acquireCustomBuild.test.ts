import { afterEach, expect, it } from "vitest";
import { getCardDefinition } from "@aegis/shared/cards/registry";
import { compiledEffects } from "@aegis/shared/effects/data";
import { blastDnaMaterialNames } from "#api/engine/cards/blastDnaMaterials";
import { digisorptionAmountFor } from "#api/engine/cards/digisorptionDigivolve";
import { perCardRegistries } from "#api/engine/cards/perCardRegistries";
import { tamerAsDigimonLevel } from "#api/engine/cards/tamerOntoDigivolve";
import { printedKeywordsOf } from "#api/engine/combat/keywords";
import { printedKeywordCache } from "#api/engine/combat/printedKeywordCache";
import { acquireCustomBuild } from "#api/engine/customCards/acquireCustomBuild";
import { registerIrCard } from "#api/engine/effects/interpreter";
import { registeredCompiledCards, registeredIrModules } from "#api/engine/effects/interpreter/compiledCards";
import {
  allowsDigiXrosMaterialsFromTrash,
  hasBlastDigivolveKeyword,
} from "#api/engine/effects/interpreter/registration/keywords";
import { getEffectModule } from "#api/engine/effects/registry";
import { buildCustomPayload } from "#api/engine/testkit/buildCustomPayload";
import { setupEngine, settleAcrossTimers } from "#api/engine/testkit/harness";
import { loadCustomPayload } from "#api/engine/testkit/loadCustomPayload";
import "#api/cards/index";

const drawOnPlay = (amount: number) => ({
  trigger: "OnPlay",
  actions: [{ kind: "Draw", controller: "mine", amount }],
});
const releases: (() => void)[] = [];

function load(payload: ReturnType<typeof buildCustomPayload>) {
  const { release } = loadCustomPayload(payload);
  releases.push(release);
  return { release, cardIds: payload.cards.map(({ definition }) => definition.cardId) };
}

function countRegistriesWith(cardId: string): number {
  return perCardRegistries.filter((registry) => (registry as Map<string, unknown>).has(cardId)).length;
}

afterEach(() => {
  releases.splice(0).forEach((release) => release());
});

it("plays a loaded custom card and resolves its effect", async () => {
  const payload = buildCustomPayload({ cards: [{ effects: [drawOnPlay(2)] }] });
  const [cardId] = load(payload).cardIds;
  const setup = setupEngine(
    { 0: { hand: [{ card: cardId!, as: "custom" }], deck: ["BT1-009", "BT1-009", "BT1-009"] } },
    { customMatch: { builds: [payload] } },
  );
  setup.state.memory = 5;
  await setup.ready();
  expect(setup.engine.applyIntent(0, { type: "playCard", instanceId: setup.inst("custom").instanceId })).toEqual({
    ok: true,
  });
  await settleAcrossTimers(() => setup.state.players[0]!.hand.length === 2);
  expect(setup.perm("custom").topCard.cardId).toBe(cardId);
  expect(setup.state.memory).toBe(2);
  expect(setup.engine.customMatch?.failure).toBeUndefined();
});

it("reduces the custom card's own play cost when the script names this card", async () => {
  const payload = buildCustomPayload({ cards: [{ effects: [drawOnPlay(1)] }] });
  const [cardId] = load(payload).cardIds;
  registerIrCard(cardId!, {
    coverage: "full",
    residual: [],
    effects: [
      {
        trigger: "Static",
        actions: [
          {
            kind: "Replacement",
            event: "wouldBePlayed",
            mode: "reduceCost",
            amount: 2,
            sourceFilter: { isSelfRef: true },
            condition: { kind: "isYourTurn" },
          },
        ],
      },
    ],
  } as never);
  const setup = setupEngine({ 0: { hand: [{ card: cardId!, as: "custom" }] } }, { customMatch: { builds: [payload] } });
  setup.state.memory = 5;
  await setup.ready();
  expect(setup.engine.applyIntent(0, { type: "playCard", instanceId: setup.inst("custom").instanceId })).toEqual({
    ok: true,
  });
  await settleAcrossTimers(() => setup.state.players[0]!.battleArea.length === 1);
  expect(setup.state.memory).toBe(4);
});

it("removes a released build from every registry and cache", () => {
  const effectText = "＜Blast DNA Digivolve ([Alpha] + [Beta])＞ as if the Tamer is a level 4 Digimon";
  const payload = buildCustomPayload({ cards: [{ facts: { effectText }, effects: [drawOnPlay(1)] }, {}] });
  const { release, cardIds } = load(payload);
  const [cardId] = cardIds;
  registerIrCard(cardId!, {
    coverage: "full",
    residual: [],
    effects: [
      { trigger: "Counter", keywords: [{ keyword: "BlastDigivolve" }], actions: [] },
      {
        trigger: "Static",
        actions: [
          {
            kind: "Replacement",
            event: "wouldDigivolve",
            mode: "reduceCost",
            amount: 2,
            cost: { kind: "suspend", target: { filter: { controller: "mine" }, count: 1 } },
          },
          {
            kind: "Replacement",
            event: "wouldBePlayed",
            additionalEffects: [{ kind: "DigiXrosExtraMaterial" }],
          },
        ],
      },
    ],
  } as never);
  expect(blastDnaMaterialNames(cardId!)).toEqual(["Alpha", "Beta"]);
  expect(tamerAsDigimonLevel(cardId!)).toBe(4);
  expect(digisorptionAmountFor(cardId!)).toBe(2);
  expect(hasBlastDigivolveKeyword(cardId!)).toBe(true);
  expect(allowsDigiXrosMaterialsFromTrash(cardId!)).toBe(true);
  expect(printedKeywordsOf(effectText)).toContain("BlastDNADigivolve");
  expect(countRegistriesWith(cardId!)).toBeGreaterThan(4);

  release();
  for (const releasedId of cardIds) {
    expect(countRegistriesWith(releasedId)).toBe(0);
    expect(getCardDefinition(releasedId)).toBeUndefined();
    expect(getEffectModule(releasedId)).toBeUndefined();
    expect(registeredCompiledCards.has(releasedId)).toBe(false);
    expect(registeredIrModules.has(releasedId)).toBe(false);
    expect(Object.hasOwn(compiledEffects, releasedId)).toBe(false);
  }
  expect(printedKeywordCache.has(effectText)).toBe(false);
});

it("keeps a build loaded until its last holder releases it, however often each one releases", () => {
  const payload = buildCustomPayload({ cards: [{ effects: [drawOnPlay(1)] }] });
  const first = load(payload);
  const second = load(payload);
  first.release();
  first.release();
  expect(getEffectModule(first.cardIds[0]!)).toBeDefined();
  second.release();
  expect(getEffectModule(first.cardIds[0]!)).toBeUndefined();
  const third = load(payload);
  second.release();
  expect(getEffectModule(third.cardIds[0]!)).toBeDefined();
});

it("keeps two builds of the same set apart", () => {
  const older = load(buildCustomPayload({ build: 1, cards: [{ effects: [drawOnPlay(1)] }] }));
  const newer = load(buildCustomPayload({ build: 2, cards: [{ effects: [drawOnPlay(2)] }] }));
  const getAmount = (cardId: string) => registeredCompiledCards.get(cardId)?.effects[0]?.actions[0];
  expect(getAmount(older.cardIds[0]!)).toMatchObject({ amount: 1 });
  expect(getAmount(newer.cardIds[0]!)).toMatchObject({ amount: 2 });
  older.release();
  expect(getEffectModule(older.cardIds[0]!)).toBeUndefined();
  expect(getAmount(newer.cardIds[0]!)).toMatchObject({ amount: 2 });
});

it.each([
  [
    "an invalid stored script",
    "invalid_script",
    buildCustomPayload({ cards: [{ effects: [drawOnPlay(1)] }, { effects: [drawOnPlay(1e9)] }] }),
  ],
  [
    "a card of another build",
    "foreign_card",
    { ...buildCustomPayload({ build: 1, cards: [{ effects: [drawOnPlay(1)] }] }), build: 2 },
  ],
  [
    "the same card twice",
    "duplicate_card",
    { ...buildCustomPayload({ cards: [] }), cards: Array(2).fill(buildCustomPayload({ cards: [{}] }).cards[0]) },
  ],
  [
    "a card that claims a script it does not have",
    "script_mismatch",
    {
      ...buildCustomPayload({ cards: [] }),
      cards: [
        {
          ...buildCustomPayload({ cards: [{ facts: { effectText: "[On Play] Draw 1." }, effects: [drawOnPlay(1)] }] })
            .cards[0]!,
          compiled: null,
        },
      ],
    },
  ],
])("refuses the whole build for %s", (_description, reason, payload) => {
  expect(acquireCustomBuild(payload)).toMatchObject({ isLoaded: false, reason });
  for (const { definition } of payload.cards) {
    expect(getCardDefinition(definition.cardId)).toBeUndefined();
    expect(getEffectModule(definition.cardId)).toBeUndefined();
  }
});
