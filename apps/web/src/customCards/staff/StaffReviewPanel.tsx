import { useEffect, useRef, useState, type ReactNode } from "react";
import type { CustomSetSummary } from "@aegis/shared/customCards/CustomSetContracts";
import { getCustomCardsErrorKey } from "@/customCards/api/getCustomCardsErrorKey";
import { ActionError } from "@/customCards/lab/shared/ActionError";
import { useRequest } from "@/customCards/lab/shared/useRequest";
import type { IconComponent } from "@/design/icons";
import { Alert, Button } from "@/design/primitives";
import type { TranslationKey } from "@/i18n/translationTypes";
import { useTranslation } from "@/i18n/useTranslation";
import "@/bugs/reportedTournaments.css";
import "@/customCards/staff/staffReview.css";

type ItemReview = {
  isReloading: boolean;
  onHandled: () => void;
  onConflict: (error: unknown) => void;
};

type Props<Item> = {
  load: () => Promise<Item[]>;
  icon: IconComponent;
  titleKey: TranslationKey;
  failedKey: TranslationKey;
  emptyKey: TranslationKey;
  renderItem: (item: Item, review: ItemReview) => ReactNode;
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
  const [handledItems, setHandledItems] = useState<readonly Item[]>([]);
  const [conflict, setConflict] = useState<unknown>();
  const conflictRef = useRef<HTMLDivElement>(null);
  const summaryRef = useRef<HTMLElement>(null);

  useEffect(() => {
    conflictRef.current?.focus();
  }, [conflict]);

  useEffect(() => {
    if (handledItems.length > 0 && document.activeElement === document.body) {
      summaryRef.current?.focus();
    }
  }, [handledItems]);

  function hideItem(item: Item) {
    setConflict(undefined);
    setHandledItems((previous) => [...previous, item]);
  }

  function showConflict(failure: unknown) {
    setConflict(failure);
    void reload();
  }

  if (isLoading && !value) {
    return <p role="status">{t("common.loading")}</p>;
  }

  const items = value?.filter((item) => !handledItems.includes(item));
  return (
    <>
      {conflict === undefined ? null : (
        <div ref={conflictRef} tabIndex={-1} className="cc-staff-focus-target">
          <ActionError error={conflict} />
        </div>
      )}
      {error === undefined ? null : (
        <Alert tone="danger" title={t(failedKey)}>
          <p>{t(getCustomCardsErrorKey(error))}</p>
          <Button variant="secondary" size="sm" onClick={() => void reload()}>
            {t("customCards.action.retry")}
          </Button>
        </Alert>
      )}
      {items ? (
        <details className="reported-tournaments" hidden={error !== undefined}>
          <summary ref={summaryRef} className="cc-staff-focus-target">
            <Icon size={16} />
            {t(titleKey, { count: items.length })}
          </summary>
          {items.length ? (
            <ul>
              {items.map((item) => (
                <li key={item.set.setId} className="reported-tournaments__item">
                  {renderItem(item, {
                    isReloading: isLoading,
                    onHandled: () => hideItem(item),
                    onConflict: showConflict,
                  })}
                </li>
              ))}
            </ul>
          ) : (
            <p className="cc-staff-empty">{t(emptyKey)}</p>
          )}
        </details>
      ) : null}
    </>
  );
}
