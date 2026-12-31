import { randomUUID } from "node:crypto";
import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { validateCustomScript } from "@aegis/shared/customCards/script/validateCustomScript";
import type { CardEffect, CompiledCard } from "@aegis/shared/effects/ir/card";
import { expect, onTestFinished } from "vitest";
import type { BoardSpec } from "#api/engine/scenario/types";
import { buildCustomPayload } from "#api/engine/testkit/buildCustomPayload";
import { assertNoLoudGap, drainMicrotasks, setupEngine } from "#api/engine/testkit/harness";
import { loadCustomPayload } from "#api/engine/testkit/loadCustomPayload";

type CustomCard = Partial<CustomCardFacts> & { effects?: unknown[] } & Pick<
    CompiledCard,
    "dnaDigivolveRequirement" | "baseGrantedDigivolve" | "digiXrosRequirement" | "assemblyRequirement"
  >;
type KeywordSpec = { reminder?: string; effects: unknown[] };
type Params<Key extends string> = {
  cards: Record<Key, CustomCard>;
  keywords?: Record<string, KeywordSpec>;
  board: (cardIds: Record<Key, string>) => BoardSpec;
  memory?: number;
  autoDeclineOptional?: boolean;
  preferOptionIndex?: number;
};

export function setupCustomScriptMatch<Key extends string>({
  cards,
  keywords = {},
  board,
  memory = 5,
  autoDeclineOptional = false,
  preferOptionIndex,
}: Params<Key>) {
  const entries = Object.entries<CustomCard>(cards);
  const cardList = Object.values<CustomCard>(cards);
  const cardsWithScripts = entries.map(([, card]) => {
    const {
      effects,
      dnaDigivolveRequirement,
      baseGrantedDigivolve,
      digiXrosRequirement,
      assemblyRequirement,
      ...facts
    } = card;
    const requirements = {
      ...(dnaDigivolveRequirement && { dnaDigivolveRequirement }),
      ...(baseGrantedDigivolve && { baseGrantedDigivolve }),
      ...(digiXrosRequirement && { digiXrosRequirement }),
      ...(assemblyRequirement && { assemblyRequirement }),
    };
    if (effects !== undefined) {
      expect(
        validateCustomScript(
          { effects, ...requirements },
          {
            keywordNames: Object.keys(keywords),
            tokenNames: cardList.flatMap(({ isToken, name = "" }) => (isToken ? [name] : [])),
          },
        ),
      ).toMatchObject({ isValid: true });
    }
    return { facts, effects, requirements };
  });
  const payload = buildCustomPayload({
    cards: cardsWithScripts,
    keywords: Object.entries(keywords).map(([name, { reminder = "", effects }]) => ({
      keywordId: randomUUID(),
      name,
      reminder,
      effects: effects as CardEffect[],
    })),
  });
  const { release } = loadCustomPayload(payload);
  onTestFinished(release);
  const cardIds = Object.fromEntries(
    entries.map(([key], index) => [key, payload.cards[index]!.definition.cardId]),
  ) as Record<Key, string>;
  const setup = setupEngine(board(cardIds), {
    autoAcceptOptional: !autoDeclineOptional,
    autoDeclineOptional,
    autoSelectCards: true,
    preferOptionIndex,
    customMatch: { builds: [payload] },
  });
  setup.state.memory = memory;

  async function resolve(): Promise<void> {
    await drainMicrotasks();
    while (setup.engine.customMatch?.isYielding === true) {
      await new Promise<void>((resolveImmediate) => setImmediate(resolveImmediate));
      await drainMicrotasks();
    }
    assertNoLoudGap(setup);
    expect(setup.engine.customMatch?.failure).toBeUndefined();
  }

  async function play(alias: string): Promise<void> {
    await setup.ready();
    const { instanceId } = setup.inst(alias);
    expect(setup.engine.applyIntent(0, { type: "playCard", instanceId })).toEqual({ ok: true });
    await resolve();
  }

  return { ...setup, cardIds, play, resolve };
}
