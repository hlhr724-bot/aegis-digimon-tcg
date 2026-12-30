import type { CustomBuildReference } from "@aegis/shared/customCards/CustomBuildReference";
import type { CustomQueueWaitingResponse } from "@aegis/shared/customCards/CustomSetContracts";
import { CustomQueueScope } from "@/customCards/play/CustomQueueScope";
import { useQueueWaiting } from "@/customCards/play/useQueueWaiting";
import { useTranslation } from "@/i18n/useTranslation";

type Props = { customBuild: CustomBuildReference; scope: CustomQueueScope; viewerQueued?: boolean };
type CountParams = Omit<Props, "viewerQueued"> & { waiting: CustomQueueWaitingResponse };

function getWaitingCount({ customBuild, scope, waiting }: CountParams): number {
  if (scope === CustomQueueScope.ANY_SET.value) {
    return waiting.anyWaitingCount;
  }
  return (
    waiting.sets.find(({ setId, build }) => setId === customBuild.setId && build === customBuild.build)?.waitingCount ??
    0
  );
}

export function QueueWaitingText({ customBuild, scope, viewerQueued = false }: Props) {
  const { t } = useTranslation();
  const waiting = useQueueWaiting();
  if (!waiting) {
    return null;
  }
  const count = getWaitingCount({ customBuild, scope, waiting });
  if (viewerQueued) {
    return (
      <span role="status">
        {count > 1 ? t("customCards.queue.waitingWithYou", { count }) : t("customCards.queue.onlyYou")}
      </span>
    );
  }
  if (count === 0) {
    return <span role="status">{t("customCards.queue.empty")}</span>;
  }
  return (
    <span role="status">
      {t(count === 1 ? "customCards.queue.waitingOne" : "customCards.queue.waitingOther", { count })}
    </span>
  );
}
