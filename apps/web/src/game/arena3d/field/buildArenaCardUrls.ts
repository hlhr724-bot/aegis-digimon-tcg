import { isCustomCardId } from "@aegis/shared/customCards/isCustomCardId";
import { getCardImageUrls } from "@/customCards/images/getCardImageUrls";

type Params = {
  cardId: string | undefined;
  artId: string | undefined;
  faceUp: boolean;
  backUrl: string;
};

export function buildArenaCardUrls({ cardId, artId, faceUp, backUrl }: Params): readonly string[] {
  if (!faceUp || !cardId) {
    return [backUrl];
  }
  const loadable = getCardImageUrls({ cardId, artId }).filter((url) => isCustomCardId(cardId) || url.startsWith("/"));
  return loadable.length > 0 ? loadable : [backUrl];
}
