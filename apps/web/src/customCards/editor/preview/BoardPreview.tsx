import type { PreviewedCard } from "@/customCards/editor/preview/PreviewedCard";
import { CustomCardFacePreview } from "@/customCards/face/CustomCardFacePreview";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/preview/preview.css";

type Props = { card: PreviewedCard };

export function BoardPreview({ card }: Props) {
  const { t } = useTranslation();
  return (
    <figure className="cc-board-preview">
      <div aria-hidden="true">
        <CustomCardFacePreview {...card} />
      </div>
      <div aria-hidden="true" data-suspended>
        <CustomCardFacePreview {...card} />
      </div>
      <figcaption>{t("customCards.editor.preview.board")}</figcaption>
    </figure>
  );
}
