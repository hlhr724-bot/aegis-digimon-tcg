/**
 * Side registry for the "digivolve this card from your hand onto one of your
 * <color> Tamers as if the Tamer is a level N Digimon" mechanic.
 *
 * Current typed IR uses a `Static` `Digivolve` action with a Tamer `target.filter`; legacy
 * records may use `TamerOntoDigivolve` with `onto`. The interpreter records their level,
 * printed Tamer colors, and any fixed cost here so the imperative digivolution validation
 * API consumes the same executable information; then
 * {@link cardData.matchingAlternateDigivolutionRequirement} derives the correctly-gated
 * requirement (Tamer base + allowed Tamer color + shared color + the printed fixed cost or
 * level-N evolution cost).
 */
import { trackPerCardRegistry } from "#api/engine/cards/trackPerCardRegistry";
import { getCardDefinition } from "@aegis/shared";
import type { TamerOntoDigivolveSpec } from "@aegis/shared/effects/readTamerOntoDigivolveSpec";

const tamerOntoSpecs = trackPerCardRegistry(new Map<string, TamerOntoDigivolveSpec>());

/** Record that `cardId` may digivolve from hand onto a Tamer treated as a level-`asLevel` base. */
export function registerTamerOntoDigivolve(cardId: string, spec: TamerOntoDigivolveSpec): void {
  tamerOntoSpecs.set(cardId, spec);
}

export function getTamerOntoDigivolveSpec(cardId: string): TamerOntoDigivolveSpec | undefined {
  return tamerOntoSpecs.get(cardId);
}

/** The "as if level N" level for a Tamer-onto card, or undefined when the card has no such path. */
export function tamerOntoDigivolveLevel(cardId: string): number | undefined {
  return tamerOntoSpecs.get(cardId)?.asLevel;
}

const AS_IF_TAMER_IS_DIGIMON = /as if (?:the|that) (?:Tamer|card) is an? (?:level|Lv\.?) ?(\d+)/i;
const asIfLevels = trackPerCardRegistry(new Map<string, number | undefined>());

/**
 * The level N of a printed "digivolve onto a Tamer as if the Tamer is a level N Digimon" route,
 * or undefined when `cardId` prints none. Such a route treats the Tamer as a Digimon that
 * digivolves (KB Q1157): Digimon digivolve watchers trigger and Digimon can't-digivolve locks
 * block it. A plain "[Digivolve] [Tamer name]" requirement digivolves the Tamer as a Tamer.
 */
export function tamerAsDigimonLevel(cardId: string): number | undefined {
  if (!asIfLevels.has(cardId)) {
    const match = AS_IF_TAMER_IS_DIGIMON.exec(getCardDefinition(cardId)?.effectText ?? "");
    asIfLevels.set(cardId, match === null ? undefined : Number(match[1]));
  }
  return asIfLevels.get(cardId);
}
