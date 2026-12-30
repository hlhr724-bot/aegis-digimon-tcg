import { customCardDefinitions } from "#shared/customCards/customCardDefinitions";

export function releaseCustomCardDefinitions(cardIds: readonly string[]): void {
  for (const cardId of cardIds) {
    customCardDefinitions.delete(cardId);
  }
}
