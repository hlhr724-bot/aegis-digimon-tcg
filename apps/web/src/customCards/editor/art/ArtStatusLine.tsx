import { ArtStatus } from "@/customCards/editor/art/ArtStatus";
import type { CardArt } from "@/customCards/editor/art/CardArt";
import { getCardEditorErrorKey } from "@/customCards/editor/getCardEditorErrorKey";
import { isRefusedImage } from "@/customCards/editor/art/isRefusedImage";
import { Icons } from "@/design/icons";
import { Alert, Button } from "@/design/primitives";
import type { TranslationKey } from "@/i18n/translationTypes";
import { useTranslation } from "@/i18n/useTranslation";

type Props = { art: CardArt; onRetry: () => void };

const PROGRESS_KEYS: Partial<Record<ArtStatus, TranslationKey>> = {
  [ArtStatus.LOADING.value]: "customCards.editor.art.loading",
  [ArtStatus.PREPARING.value]: "customCards.editor.art.preparing",
  [ArtStatus.CHECKING.value]: "customCards.editor.art.checking",
  [ArtStatus.ACCEPTED.value]: "customCards.editor.art.accepted",
};

export function ArtStatusLine({ art: { status, error }, onRetry }: Props) {
  const { t } = useTranslation();
  if (error !== undefined) {
    const canRetry = status === ArtStatus.UPLOAD_FAILED.value || status === ArtStatus.UNAVAILABLE.value;
    return (
      <Alert
        tone="danger"
        title={t(isRefusedImage(error) ? "customCards.editor.art.refused" : "customCards.editor.art.notUsed")}
      >
        <p>{t(getCardEditorErrorKey(error))}</p>
        {canRetry ? (
          <Button variant="secondary" size="sm" icon={Icons.RotateCcw} onClick={onRetry}>
            {t("customCards.action.retry")}
          </Button>
        ) : null}
      </Alert>
    );
  }
  const progressKey = PROGRESS_KEYS[status];
  return progressKey === undefined ? null : (
    <p className="cc-art-status" role="status" data-status={status}>
      {status === ArtStatus.ACCEPTED.value ? <Icons.CircleCheck size={16} /> : <Icons.Clock size={16} />}
      {t(progressKey)}
    </p>
  );
}
