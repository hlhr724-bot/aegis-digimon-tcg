import type { CustomBuildReference } from "@aegis/shared/customCards/CustomBuildReference";
import { CustomQueueScope } from "@/customCards/play/CustomQueueScope";
import { QueueWaitingText } from "@/customCards/play/QueueWaitingText";
import { Alert, Switch } from "@/design/primitives";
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
      <p>{t(isAnySet ? "customCards.queue.anySet" : "customCards.queue.sameSetOnly")}</p>
      <p>
        <QueueWaitingText customBuild={customBuild} scope={scope} />
      </p>
      <Switch
        checked={!isAnySet}
        label={t("customCards.queue.limit")}
        description={t("customCards.queue.limitHint")}
        onChange={(isLimited) =>
          onChange(isLimited ? CustomQueueScope.SAME_BUILD.value : CustomQueueScope.ANY_SET.value)
        }
      />
      {isAnySet ? <Alert title={t("customCards.queue.noticeTitle")}>{t("customCards.queue.notice")}</Alert> : null}
    </>
  );
}
