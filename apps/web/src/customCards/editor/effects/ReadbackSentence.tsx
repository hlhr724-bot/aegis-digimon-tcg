import type { ReadbackSegment, ReadbackValueSegment } from "@aegis/shared/customCards/script/CustomScriptReadback";
import { renderReadbackSegments } from "@aegis/shared/customCards/script/renderReadbackSegments";
import { capitalizeFirst } from "@/customCards/editor/effects/capitalizeFirst";
import { isEditableReadbackValue } from "@/customCards/editor/effects/isEditableReadbackValue";
import type { ReadbackMessages } from "@/customCards/editor/effects/ReadbackMessages";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/effects/effects.css";

type Props = {
  segments: readonly ReadbackSegment[];
  messages: ReadbackMessages;
  onEditValue?: (value: ReadbackValueSegment, token: HTMLElement) => void;
};

export function ReadbackSentence({ segments, messages, onEditValue }: Props) {
  const { t } = useTranslation();
  const pieces = renderReadbackSegments({ segments, messages });
  const firstWords = pieces.findIndex(({ text }) => text.trim() !== "");
  return (
    <span className="cc-readback-sentence">
      {pieces.map(({ text: pieceText, value }, index) => {
        const text = index === firstWords ? capitalizeFirst(pieceText.trimStart()) : pieceText;
        return value && onEditValue && isEditableReadbackValue(value) ? (
          <button
            key={index}
            type="button"
            className="cc-value-token"
            aria-label={t("customCards.editor.value.change", { value: text })}
            onClick={(event) => onEditValue(value, event.currentTarget)}
          >
            {text}
          </button>
        ) : (
          <span key={index}>{text}</span>
        );
      })}
    </span>
  );
}
