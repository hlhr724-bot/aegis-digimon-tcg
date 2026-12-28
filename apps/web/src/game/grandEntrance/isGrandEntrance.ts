import { getCardDefinition } from "@aegis/shared/cards/registry";
import { CardKind } from "@aegis/shared/schema/enums";

const GRAND_ENTRANCE_LEVEL = 6;

export function isGrandEntrance(cardId: string): boolean {
  const definition = getCardDefinition(cardId);
  return definition?.kinds.includes(CardKind.Digimon) === true && (definition.level ?? 0) >= GRAND_ENTRANCE_LEVEL;
}
