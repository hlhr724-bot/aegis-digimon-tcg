import { useState, type ReactNode } from "react";
import type { CustomSetSummary } from "@aegis/shared/customCards/CustomSetContracts";
import { getCustomCardsErrorKey } from "@/customCards/api/getCustomCardsErrorKey";
import { useRequest } from "@/customCards/lab/shared/useRequest";
import type { IconComponent } from "@/design/icons";
import { Alert, Button } from "@/design/primitives";
import type { TranslationKey } from "@/i18n/translationTypes";
import { useTranslation } from "@/i18n/useTranslation";
import "@/bugs/reportedTournaments.css";
import "@/customCards/staff/staffReview.css";

type Props<Item> = {
  load: () => Promise<Item[]>;
  icon: IconComponent;
  titleKey: TranslationKey;
  failedKey: TranslationKey;
  emptyKey: TranslationKey;
  renderItem: (item: Item, onHandled: () => void) => ReactNode;
};

export function StaffReviewPanel<Item extends { set: CustomSetSummary }>({
  load,
  icon: Icon,
  titleKey,
  failedKey,
  emptyKey,
  renderItem,
}: Props<Item>) {
  const { t } = useTranslation();
  const { value, error, isLoading, reload } = useRequest(load);
  const [handledSetIds, setHandledSetIds] = useState<readonly string[]>([]);

  if (isLoading) {
    return <p role="status">{t("common.loading")}</p>;
  }
  if (!value) {
    return (
      <Alert tone="danger" title={t(failedKey)}>
        <p>{t(getCustomCardsErrorKey(error))}</p>
        <Button variant="secondary" size="sm" onClick={() => void reload()}>
          {t("customCards.action.retry")}
        </Button>
      </Alert>
    );
  }

  const items = value.filter(({ set }) => !handledSetIds.includes(set.setId));
  return (
    <details className="reported-tournaments">
      <summary>
        <Icon size={16} />
        {t(titleKey, { count: items.length })}
      </summary>
      {items.length ? (
        <ul>
          {items.map((item) => (
            <li key={item.set.setId} className="reported-tournaments__item">
              {renderItem(item, () => setHandledSetIds((previous) => [...previous, item.set.setId]))}
            </li>
          ))}
        </ul>
      ) : (
        <p className="cc-staff-empty">{t(emptyKey)}</p>
      )}
    </details>
  );
}
