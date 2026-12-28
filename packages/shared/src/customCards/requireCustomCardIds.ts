import { isCustomCardId } from "#shared/customCards/isCustomCardId";

export function requireCustomCardIds(cardIds: readonly string[]): void {
  const officialId = cardIds.find((cardId) => !isCustomCardId(cardId));
  if (officialId !== undefined) {
    throw new Error(`Not a custom card id: ${officialId}`);
  }
}
