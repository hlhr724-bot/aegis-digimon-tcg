import { CustomQueueScope } from "@/customCards/play/CustomQueueScope";
import { Icons } from "@/design/icons";
import { Switch } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";

type Props = {
  scope: CustomQueueScope;
  onChange: (scope: CustomQueueScope) => void;
};

export function QueuePanel({ scope, onChange }: Props) {
  const { t } = useTranslation();
  const isAnySet = scope === CustomQueueScope.ANY_SET.value;
  return (
    <>
      <Switch
        checked={!isAnySet}
        label={t("customCards.queue.limit")}
        description={t("customCards.queue.limitHint")}
        onChange={(isLimited) =>
          onChange(isLimited ? CustomQueueScope.SAME_BUILD.value : CustomQueueScope.ANY_SET.value)
        }
      />
      {isAnySet ? (
        <details className="cc-play-notice">
          <summary>
            <Icons.Info size={16} />
            {t("customCards.queue.noticeTitle")}
            <Icons.ChevronDown size={14} />
          </summary>
          <p>{t("customCards.queue.notice")}</p>
        </details>
      ) : null}
    </>
  );
}
