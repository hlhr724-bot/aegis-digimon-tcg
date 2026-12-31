import { customCardDefinitions } from "#shared/customCards/customCardDefinitions";
import { refreshCustomNameExclusions } from "#shared/customCards/refreshCustomNameExclusions";

export function releaseCustomCardDefinitions(cardIds: readonly string[]): void {
  for (const cardId of cardIds) {
    customCardDefinitions.delete(cardId);
  }
  refreshCustomNameExclusions();
}
