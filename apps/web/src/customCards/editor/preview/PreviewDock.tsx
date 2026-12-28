import type { ReactNode } from "react";
import type { HalfScriptedSentences } from "@aegis/shared/customCards/HalfScriptedSentences";
import { ScriptModeBadge } from "@/customCards/components/ScriptModeBadge";
import type { PreviewedCard } from "@/customCards/editor/preview/PreviewedCard";
import { CustomCardFacePreview } from "@/customCards/face/CustomCardFacePreview";
import type { CustomCardTextBlock } from "@/customCards/face/CustomCardTextBlock";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/preview/preview.css";

type Props = {
  card: PreviewedCard;
  isAutomatic: boolean;
  sentences: HalfScriptedSentences;
  onOverflowsChange: (overflows: CustomCardTextBlock[]) => void;
  onOpen: () => void;
  children: ReactNode;
};

export function PreviewDock({ card, isAutomatic, sentences, onOverflowsChange, onOpen, children }: Props) {
  const { t } = useTranslation();
  return (
    <section className="cc-preview-dock" aria-label={t("customCards.editor.preview.title")}>
      <button type="button" aria-label={t("customCards.editor.preview.open")} onClick={onOpen}>
        <CustomCardFacePreview {...card} onOverflowsChange={onOverflowsChange} />
      </button>
      <div>
        <b>{card.facts.name || t("customCards.name.unnamedCard")}</b>
        <ScriptModeBadge isScripted={isAutomatic} sentences={sentences} />
      </div>
      {children}
    </section>
  );
}
