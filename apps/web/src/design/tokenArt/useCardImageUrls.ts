import { useMemo } from "react";
import { useCustomBuildVersion } from "@/customCards/builds/useCustomBuildVersion";
import { getCardImageUrls } from "@/customCards/images/getCardImageUrls";
import { useTokenArt } from "@/design/tokenArt/useTokenArt";
import { useViewerCardArtId } from "@/screens/cardLanguage/useViewerCardArtId";

type Params = { cardId: string | undefined; artId?: string };

export function useCardImageUrls({ cardId, artId }: Params): string[] {
  const customBuildVersion = useCustomBuildVersion();
  const custom = useTokenArt(cardId);
  const shownArtId = useViewerCardArtId({ cardId, artId });
  return useMemo(() => {
    const defaults = getCardImageUrls({ cardId, artId: shownArtId });
    return custom ? [custom, ...defaults] : defaults;
  }, [cardId, shownArtId, custom, customBuildVersion]);
}
