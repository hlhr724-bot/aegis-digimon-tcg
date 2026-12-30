import { CUSTOM_QUEUE_ANY } from "@aegis/shared/customCards/customQueueAny";
import { parseCustomBuildReference } from "@aegis/shared/customCards/parseCustomBuildReference";
import { useCustomBuilds } from "@/customCards/builds/useCustomBuilds";
import { SetIdentityRow } from "@/customCards/components/SetIdentityRow";
import { customBuildStore } from "@/customCards/builds/customBuildStore";
import { CustomQueueScope } from "@/customCards/play/CustomQueueScope";
import { QueueWaitingText } from "@/customCards/play/QueueWaitingText";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/play/customPlay.css";

type Props = { customBuild: string; customQueue: string | undefined; isRoom: boolean };

export function CustomWaitingStatus({ customBuild, customQueue, isRoom }: Props) {
  const { t } = useTranslation();
  const reference = parseCustomBuildReference(customBuild);
  const { builds } = useCustomBuilds(customBuild);
  const payload = builds[0]?.payload;
  if (!reference) {
    return null;
  }
  const version = payload?.version ?? null;
  return (
    <div className="cc-waiting">
      {payload ? (
        <SetIdentityRow
          name={payload.name}
          colors={customBuildStore.getSetIdentity(reference)?.colors ?? []}
          iconImageHash={customBuildStore.getSetIdentity(reference)?.iconImageHash}
          authorName={payload.authorName}
          build={{ build: reference.build, version }}
          locked={isRoom}
        />
      ) : null}
      {isRoom && version !== null ? <p>{t("customCards.room.usesVersion", { version })}</p> : null}
      {customQueue ? (
        <>
          <p>{t(customQueue === CUSTOM_QUEUE_ANY ? "customCards.queue.anySet" : "customCards.queue.sameSetOnly")}</p>
          <p>
            <QueueWaitingText
              viewerQueued
              customBuild={reference}
              scope={
                customQueue === CUSTOM_QUEUE_ANY ? CustomQueueScope.ANY_SET.value : CustomQueueScope.SAME_BUILD.value
              }
            />
          </p>
        </>
      ) : null}
    </div>
  );
}
