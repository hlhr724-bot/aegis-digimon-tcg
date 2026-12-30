import { CustomCardArtFrame } from "@/customCards/mark/CustomCardArtFrame";
import { useTranslatedCardName } from "@/i18n/useTranslatedCardName";
import { useCardImageUrls } from "@/design/tokenArt/useCardImageUrls";
import { useState, useEffect } from "react";
import { getCardDefinition } from "@aegis/shared";
import { isCustomCardId } from "@aegis/shared/customCards/isCustomCardId";
import { CardBack } from "../../design/cards";
import { Sigil } from "@/design/Sigil";
import { COLORS, colorKey } from "../../design/theme";

/** Self-contained card art with image fallback to the color Sigil (no hover zoom). */
export function CardArt({ cardId, artId, width }: { cardId: string; artId?: string; width: number }) {
  const getCardName = useTranslatedCardName();
  const def = getCardDefinition(cardId);
  const urls = useCardImageUrls({ cardId, artId });
  const [idx, setIdx] = useState(0);
  useEffect(() => setIdx(0), [cardId, artId, urls]);
  const h = Math.round(width * 1.4);
  if (!def) {
    return <CardBack width={width} label={isCustomCardId(cardId) ? undefined : cardId} useSelectedSleeve={false} />;
  }
  const frameStyle = { width, height: h, borderRadius: 10, flexShrink: 0 };
  if (idx >= urls.length) {
    return (
      <CustomCardArtFrame cardId={cardId} style={frameStyle}>
        <div
          style={{
            ...frameStyle,
            background: `radial-gradient(${COLORS[colorKey(def.colors[0])].soft}, var(--ds-fill))`,
            display: "grid",
            placeItems: "center",
          }}
        >
          <Sigil cardId={def.cardId} color={colorKey(def.colors[0])} size={Math.round(h * 0.4)} />
        </div>
      </CustomCardArtFrame>
    );
  }
  return (
    <CustomCardArtFrame cardId={cardId} style={frameStyle}>
      <img
        src={urls[idx]}
        alt={getCardName(def.cardId)}
        onError={() => setIdx((i) => i + 1)}
        style={{ ...frameStyle, objectFit: "cover", objectPosition: "top" }}
      />
    </CustomCardArtFrame>
  );
}
