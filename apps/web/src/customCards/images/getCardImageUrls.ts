import { cardImageUrls } from "@aegis/shared/cards/images";
import { getCardDefinition } from "@aegis/shared/cards/registry";
import { isCustomCardId } from "@aegis/shared/customCards/isCustomCardId";
import { getCustomImageUrl } from "@/customCards/api/getCustomImageUrl";

type Params = { cardId: string | undefined; artId?: string };

export function getCardImageUrls({ cardId, artId }: Params): string[] {
  if (!isCustomCardId(cardId)) {
    return cardImageUrls(cardId, artId);
  }
  const hash = getCardDefinition(cardId)?.custom?.faceImageHash;
  return hash ? [getCustomImageUrl(hash)] : [];
}
