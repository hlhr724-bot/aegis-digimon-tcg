import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { validateCustomScript } from "@aegis/shared/customCards/script/validateCustomScript";
import { expect, onTestFinished } from "vitest";
import type { BoardSpec } from "#api/engine/scenario/types";
import { buildCustomPayload } from "#api/engine/testkit/buildCustomPayload";
import { assertNoLoudGap, drainMicrotasks, setupEngine } from "#api/engine/testkit/harness";
import { loadCustomPayload } from "#api/engine/testkit/loadCustomPayload";

type CustomCard = Partial<CustomCardFacts> & { effects?: unknown[] };
type Params<Key extends string> = {
  cards: Record<Key, CustomCard>;
  board: (cardIds: Record<Key, string>) => BoardSpec;
  memory?: number;
  autoDeclineOptional?: boolean;
};

export function setupCustomScriptMatch<Key extends string>({
  cards,
  board,
  memory = 5,
  autoDeclineOptional = false,
}: Params<Key>) {
  const entries = Object.entries<CustomCard>(cards);
  for (const [, { effects }] of entries) {
    if (effects !== undefined) {
      expect(validateCustomScript({ effects })).toMatchObject({ isValid: true });
    }
  }
  const payload = buildCustomPayload({ cards: entries.map(([, { effects, ...facts }]) => ({ facts, effects })) });
  const { release } = loadCustomPayload(payload);
  onTestFinished(release);
  const cardIds = Object.fromEntries(
    entries.map(([key], index) => [key, payload.cards[index]!.definition.cardId]),
  ) as Record<Key, string>;
  const setup = setupEngine(board(cardIds), {
    autoAcceptOptional: !autoDeclineOptional,
    autoDeclineOptional,
    autoSelectCards: true,
    customMatch: { builds: [payload] },
  });
  setup.state.memory = memory;

  async function resolve(): Promise<void> {
    await drainMicrotasks();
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
