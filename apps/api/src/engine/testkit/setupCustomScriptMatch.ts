import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { validateCustomScript } from "@aegis/shared/customCards/script/validateCustomScript";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { expect, onTestFinished } from "vitest";
import type { BoardSpec } from "#api/engine/scenario/types";
import { buildCustomPayload } from "#api/engine/testkit/buildCustomPayload";
import { assertNoLoudGap, drainMicrotasks, setupEngine } from "#api/engine/testkit/harness";
import { loadCustomPayload } from "#api/engine/testkit/loadCustomPayload";

type CustomCard = Partial<CustomCardFacts> & { effects?: unknown[] } & Pick<
    CompiledCard,
    "dnaDigivolveRequirement" | "baseGrantedDigivolve"
  >;
type Params<Key extends string> = {
  cards: Record<Key, CustomCard>;
  board: (cardIds: Record<Key, string>) => BoardSpec;
  memory?: number;
  autoDeclineOptional?: boolean;
  preferOptionIndex?: number;
};

export function setupCustomScriptMatch<Key extends string>({
  cards,
  board,
  memory = 5,
  autoDeclineOptional = false,
  preferOptionIndex,
}: Params<Key>) {
  const entries = Object.entries<CustomCard>(cards);
  const cardsWithScripts = entries.map(([, { effects, dnaDigivolveRequirement, baseGrantedDigivolve, ...facts }]) => {
    const requirements = {
      ...(dnaDigivolveRequirement && { dnaDigivolveRequirement }),
      ...(baseGrantedDigivolve && { baseGrantedDigivolve }),
    };
    if (effects !== undefined) {
      expect(validateCustomScript({ effects, ...requirements })).toMatchObject({ isValid: true });
    }
    return { facts, effects, requirements };
  });
  const payload = buildCustomPayload({ cards: cardsWithScripts });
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
