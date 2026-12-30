import type { HalfScriptedSentences } from "@aegis/shared/customCards/HalfScriptedSentences";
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
  sentences: HalfScriptedSentences;
  onOverflowsChange?: (overflows: CustomCardTextBlock[]) => void;
};

export function CardPreview({ card, isAutomatic, sentences, onOverflowsChange }: Props) {
  return (
    <div className="cc-card-preview">
      <CustomCardFacePreview {...card} onOverflowsChange={onOverflowsChange} />
      <ScriptModeBadge isScripted={isAutomatic} sentences={sentences} />
      <BoardPreview card={card} />
      <FanMadeNotice />
    </div>
  );
}
