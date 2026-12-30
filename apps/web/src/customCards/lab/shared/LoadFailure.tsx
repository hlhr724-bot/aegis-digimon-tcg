import { getCustomCardsErrorKey } from "@/customCards/api/getCustomCardsErrorKey";
import { Icons } from "@/design/icons";
import { Alert, Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/lab/shared/lab.css";

type Props = { title: string; error?: unknown; onRetry: () => void };

export function LoadFailure({ title, error, onRetry }: Props) {
  const { t } = useTranslation();
  return (
    <Alert tone="danger" title={title}>
      <p className="cc-load-failure">{t(getCustomCardsErrorKey(error))}</p>
      <Button variant="secondary" size="sm" icon={Icons.RotateCcw} onClick={onRetry}>
        {t("customCards.action.retry")}
      </Button>
    </Alert>
  );
}
