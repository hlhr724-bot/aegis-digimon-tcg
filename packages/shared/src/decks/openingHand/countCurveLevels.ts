import { getCardDefinition } from "#shared/cards/registry";
import { CardKind } from "#shared/schema/enums";

const NON_DIGIMON = 0;
const TOP_LEVEL = 6;

export function countCurveLevels(cardIds: readonly string[]): number[] {
  const counts = Array.from({ length: TOP_LEVEL + 1 }, () => 0);
  for (const cardId of cardIds) {
    const definition = getCardDefinition(cardId);
    const level = definition?.kinds.includes(CardKind.Digimon) ? definition.level : undefined;
    counts[Math.min(level ?? NON_DIGIMON, TOP_LEVEL)]! += 1;
  }
  return counts;
}
