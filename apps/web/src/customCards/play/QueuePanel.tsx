import type { CustomBuildReference } from "@aegis/shared/customCards/CustomBuildReference";
import { CustomQueueScope } from "@/customCards/play/CustomQueueScope";
import { QueueWaitingText } from "@/customCards/play/QueueWaitingText";
import { Icons } from "@/design/icons";
import { Switch } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";

type Props = {
  customBuild: CustomBuildReference;
  scope: CustomQueueScope;
  onChange: (scope: CustomQueueScope) => void;
};

export function QueuePanel({ customBuild, scope, onChange }: Props) {
  const { t } = useTranslation();
  const isAnySet = scope === CustomQueueScope.ANY_SET.value;
  return (
    <>
      <p className="cc-play-scope">{t(isAnySet ? "customCards.queue.anySet" : "customCards.queue.sameSetOnly")}</p>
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
      <div className="cc-play-wait">
        <Icons.Clock size={16} />
        <QueueWaitingText customBuild={customBuild} scope={scope} />
      </div>
    </>
  );
}
