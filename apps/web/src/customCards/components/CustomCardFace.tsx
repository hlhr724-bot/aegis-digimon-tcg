import { getCardDefinition } from "@aegis/shared/cards/registry";
import { CoverThumb } from "@/design/cards";
import { paletteFor } from "@/design/theme";
import "@/customCards/components/customCardFace.css";

type Props = { cardId: string; artId?: string };

export function CustomCardFace({ cardId, artId }: Props) {
  const definition = getCardDefinition(cardId);
  return (
    <span className="cc-card-face" style={{ borderColor: paletteFor(definition?.colors).edge }}>
      <CoverThumb
        key={cardId}
        coverCardId={cardId}
        artId={artId}
        sigilColor={definition?.colors[0]}
        objectPosition="center"
      />
    </span>
  );
}
