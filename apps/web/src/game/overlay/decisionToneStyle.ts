import type { CSSProperties } from "react";
import { getCardDefinition } from "@aegis/shared";
import { paletteFor } from "@/design/theme";

type Params = { cardId?: string };

export function decisionToneStyle({ cardId }: Params): CSSProperties {
  const colors = cardId ? getCardDefinition(cardId)?.colors : undefined;
  return colors?.length ? ({ "--decision-tone": paletteFor(colors).base } as CSSProperties) : {};
}
