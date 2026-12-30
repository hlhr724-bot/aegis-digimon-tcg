import type { CSSProperties, ReactNode } from "react";
import { isCustomCardId } from "@aegis/shared/customCards/isCustomCardId";
import { CustomCardMark } from "@/customCards/mark/CustomCardMark";

type Props = {
  cardId: string;
  style: CSSProperties;
  children: ReactNode;
};

export function CustomCardArtFrame({ cardId, style, children }: Props) {
  if (!isCustomCardId(cardId)) {
    return children;
  }
  return (
    <span style={{ position: "relative", display: "block", overflow: "hidden", ...style }}>
      {children}
      <CustomCardMark cardId={cardId} />
    </span>
  );
}
