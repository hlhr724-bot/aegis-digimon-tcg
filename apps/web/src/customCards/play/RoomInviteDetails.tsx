import { useState } from "react";
import type { CustomBuildPayload } from "@aegis/shared/customCards/CustomBuildContracts";
import { customBuildStore } from "@/customCards/builds/customBuildStore";
import { CustomCardGrid } from "@/customCards/components/CustomCardGrid";
import { CustomCardTile } from "@/customCards/components/CustomCardTile";
import { CustomCardZoomDialog } from "@/customCards/components/CustomCardZoomDialog";
import { FanMadeNotice } from "@/customCards/components/FanMadeNotice";
import { SetIdentityRow } from "@/customCards/components/SetIdentityRow";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";

type Props = {
  payload: CustomBuildPayload;
  onAccept: () => void;
  onOpenSet: () => void;
  onLeave: () => void;
};

const SHOWN_CARDS = 4;

export function RoomInviteDetails({ payload, onAccept, onOpenSet, onLeave }: Props) {
  const { t } = useTranslation();
  const [openCardId, setOpenCardId] = useState<string>();
  const { name, authorName, cards, version } = payload;
  const scriptedCount = cards.filter(({ definition }) => definition.custom.isScripted).length;
  return (
    <>
      <section className="lobby-setup">
        <h2 className="lobby-setup__title">{t("customCards.join.set")}</h2>
        <SetIdentityRow
          locked
          name={name}
          colors={customBuildStore.getSetIdentity(payload)?.colors ?? []}
          iconImageHash={customBuildStore.getSetIdentity(payload)?.iconImageHash}
          authorName={authorName}
          build={payload}
        />
        <p>
          {t("customCards.join.cardCounts", { scripted: scriptedCount, manual: cards.length - scriptedCount })}
          {version === null ? null : ` ${t("customCards.room.usesVersion", { version })}`}
        </p>
        <CustomCardGrid>
          {cards.slice(0, SHOWN_CARDS).map(({ definition: { cardId } }) => (
            <CustomCardTile key={cardId} cardId={cardId} onOpen={setOpenCardId} />
          ))}
        </CustomCardGrid>
      </section>
      <section className="lobby-setup">
        <h2 className="lobby-setup__title">{t("customCards.join.before")}</h2>
        <FanMadeNotice />
        <p>{t("customCards.join.howCardsWork")}</p>
        <p>{t("customCards.join.onlyThisRoom")}</p>
      </section>
      <div className="cc-play-actions">
        <Button onClick={onAccept}>{t("customCards.join.accept")}</Button>
        <Button variant="secondary" onClick={onOpenSet}>
          {t("customCards.join.look")}
        </Button>
        <Button variant="ghost" onClick={onLeave}>
          {t("customCards.join.leave")}
        </Button>
      </div>
      {openCardId ? <CustomCardZoomDialog cardId={openCardId} onClose={() => setOpenCardId(undefined)} /> : null}
    </>
  );
}
