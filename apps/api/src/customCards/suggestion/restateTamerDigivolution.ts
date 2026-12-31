import type { CardDefinition } from "@aegis/shared/cards/types";
import type { CardEffect } from "@aegis/shared/effects/ir/card";
import { readTamerOntoDigivolveSpec } from "@aegis/shared/effects/readTamerOntoDigivolveSpec";
import { CardColor } from "@aegis/shared/schema/enums";

type Params = { effect: CardEffect; definition: Pick<CardDefinition, "effectText"> };

const treatedTamer = /as if (?:the tamer|that card) is a level \d+ (?<color>[a-z]+) digimon/i;

export function restateTamerDigivolution({ effect, definition: { effectText = "" } }: Params): CardEffect {
  const spec = effect.actions.length === 1 ? readTamerOntoDigivolveSpec([effect]) : undefined;
  if (spec === undefined || spec.asColors !== undefined || spec.baseNames !== undefined) {
    return effect;
  }
  const { asLevel, baseColors, costOverride } = spec;
  const printedColor = treatedTamer.exec(effectText)?.groups?.color?.toLowerCase();
  const color = Object.values(CardColor).find((name) => name.toLowerCase() === printedColor);
  return {
    ...effect,
    actions: [
      {
        kind: "Digivolve",
        target: {
          filter: { controller: "mine", kind: ["Tamer"], ...(baseColors && { colors: baseColors }) },
          count: 1,
        },
        from: ["hand"],
        payCost: true,
        asLevel,
        ...(color !== undefined && { virtualBase: { level: asLevel, colors: [color] } }),
        ...(costOverride !== undefined && { costOverride }),
      },
    ],
  };
}
