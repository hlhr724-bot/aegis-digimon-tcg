import { FanMadeNotice } from "@/customCards/components/FanMadeNotice";
import { ScriptModeBadge } from "@/customCards/components/ScriptModeBadge";
import { BoardPreview } from "@/customCards/editor/preview/BoardPreview";
import type { PreviewedCard } from "@/customCards/editor/preview/PreviewedCard";
import { CustomCardFacePreview } from "@/customCards/face/CustomCardFacePreview";
import type { CustomCardTextBlock } from "@/customCards/face/CustomCardTextBlock";
import "@/customCards/editor/preview/preview.css";

type Props = {
  card: PreviewedCard;
  isAutomatic: boolean;
  onOverflowsChange?: (overflows: CustomCardTextBlock[]) => void;
};

export function CardPreview({ card, isAutomatic, onOverflowsChange }: Props) {
  return (
    <div className="cc-card-preview">
      <CustomCardFacePreview {...card} onOverflowsChange={onOverflowsChange} />
      <ScriptModeBadge isScripted={isAutomatic} />
      <BoardPreview card={card} />
      <FanMadeNotice />
    </div>
  );
}
