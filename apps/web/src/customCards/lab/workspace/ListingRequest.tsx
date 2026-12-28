import { useId, useRef, useState } from "react";
import { CustomListingStatus } from "@aegis/shared/customCards/CustomListingStatus";
import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { CustomSetVisibility } from "@aegis/shared/customCards/CustomSetVisibility";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import type { useAction } from "@/customCards/lab/shared/useAction";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/lab/workspace/workspace.css";

type Props = Pick<ReturnType<typeof useAction>, "isPending" | "run"> & {
  set: OwnCustomSet;
  onReload: () => Promise<void>;
};

const STAFF_CHECK_KEYS = [
  "cardLab.listing.checkImages",
  "cardLab.listing.checkNames",
  "cardLab.listing.checkScripts",
] as const;

export function ListingRequest({ set, isPending, run, onReload }: Props) {
  const { t } = useTranslation();
  const titleId = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [isAsking, setIsAsking] = useState(false);
  const [isConfirmed, setIsConfirmed] = useState(false);
  const { setId, visibility, listing } = set;
  const isListed = visibility === CustomSetVisibility.LISTED.value;
  const isDraft = visibility === CustomSetVisibility.DRAFT.value;
  const isPendingReview = listing.status === CustomListingStatus.PENDING.value;
  const isRejected = listing.status === CustomListingStatus.REJECTED.value;

  function sendListingAction(send: (params: { setId: string }) => Promise<unknown>) {
    void run(async () => {
      await send({ setId });
      setIsAsking(false);
      setIsConfirmed(false);
      await onReload();
      titleRef.current?.focus();
    });
  }

  function renderStatus() {
    if (isDraft) {
      return <p>{t("cardLab.listing.needsUnlisted")}</p>;
    }
    if (isListed || isPendingReview) {
      return (
        <>
          <p>{t(isListed ? "cardLab.listing.listed" : "cardLab.listing.pending")}</p>
          <Button
            variant="secondary"
            size="sm"
            disabled={isPending}
            onClick={() => sendListingAction(customCardsApi.withdrawListing)}
          >
            {t(isListed ? "cardLab.listing.unlist" : "cardLab.listing.withdraw")}
          </Button>
        </>
      );
    }
    return (
      <>
        <p>{t(isRejected ? "cardLab.listing.rejected" : "cardLab.listing.none")}</p>
        {isRejected && listing.note ? <p>{t("cardLab.workspace.staffNote", { note: listing.note })}</p> : null}
        {isAsking ? (
          <>
            <div>
              <b>{t("cardLab.listing.staffCheck")}</b>
              <ul>
                {STAFF_CHECK_KEYS.map((key) => (
                  <li key={key}>{t(key)}</li>
                ))}
              </ul>
            </div>
            <label className="cc-listing-confirm">
              <input type="checkbox" checked={isConfirmed} onChange={(event) => setIsConfirmed(event.target.checked)} />
              <span>{t("cardLab.listing.confirm")}</span>
            </label>
            <Button
              size="sm"
              icon={Icons.Send}
              disabled={!isConfirmed || isPending}
              onClick={() => sendListingAction(customCardsApi.requestListing)}
            >
              {t("cardLab.listing.send")}
            </Button>
          </>
        ) : (
          <Button variant="secondary" size="sm" icon={Icons.Globe} onClick={() => setIsAsking(true)}>
            {t(isRejected ? "cardLab.listing.askAgain" : "cardLab.listing.ask")}
          </Button>
        )}
      </>
    );
  }

  return (
    <section className="cc-listing" aria-labelledby={titleId}>
      <h3 id={titleId} ref={titleRef} tabIndex={-1}>
        {t("cardLab.listing.title")}
      </h3>
      {renderStatus()}
    </section>
  );
}
