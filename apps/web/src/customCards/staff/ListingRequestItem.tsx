import { useState } from "react";
import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import { CustomListingDecision } from "@aegis/shared/customCards/CustomListingDecision";
import type { CustomListingRequest } from "@aegis/shared/customCards/CustomModerationContracts";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import { ActionError } from "@/customCards/lab/shared/ActionError";
import { hasCustomCardsError } from "@/customCards/lab/shared/hasCustomCardsError";
import { useAction } from "@/customCards/lab/shared/useAction";
import { StaffNoteField } from "@/customCards/staff/StaffNoteField";
import { StaffSetLink } from "@/customCards/staff/StaffSetLink";
import { Button } from "@/design/primitives";
import { relativeTime } from "@/i18n/relativeTime";
import { useTranslation } from "@/i18n/useTranslation";

type Props = {
  request: CustomListingRequest;
  isReloading: boolean;
  onDecided: () => void;
  onConflict: (error: unknown) => void;
};

export function ListingRequestItem({ request: { set, requestedAt }, isReloading, onDecided, onConflict }: Props) {
  const { t, locale } = useTranslation();
  const { isPending, error, run } = useAction();
  const [note, setNote] = useState("");
  const { build, cardCount } = set.latestBuild;
  const isDisabled = isPending || isReloading;

  const decide = (decision: CustomListingDecision) =>
    run(async () => {
      try {
        await customCardsApi.decideListing({
          setId: set.setId,
          request: { decision, expectedBuild: build, ...(note.trim() && { note: note.trim() }) },
        });
      } catch (failure) {
        if (!hasCustomCardsError({ error: failure, code: CustomCardsError.REPORTS_CHANGED.value })) {
          throw failure;
        }
        onConflict(failure);
        return;
      }
      onDecided();
    });

  return (
    <>
      <StaffSetLink set={set} />
      {set.description ? <p className="cc-staff-description">{set.description}</p> : null}
      <span className="reported-tournaments__meta">
        {t(cardCount === 1 ? "customCards.set.cardCountOne" : "customCards.set.cardCountOther", { count: cardCount })} ·{" "}
        <time dateTime={new Date(requestedAt).toISOString()}>
          {t("customCards.staff.listing.requested", { date: relativeTime({ at: requestedAt, locale }) })}
        </time>
      </span>
      <StaffNoteField value={note} onChange={setNote} />
      <ActionError error={error} />
      <div className="reported-tournaments__actions">
        <Button size="sm" disabled={isDisabled} onClick={() => void decide(CustomListingDecision.APPROVE.value)}>
          {t("customCards.staff.listing.approve")}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={isDisabled}
          onClick={() => void decide(CustomListingDecision.REJECT.value)}
        >
          {t("customCards.staff.listing.decline")}
        </Button>
      </div>
    </>
  );
}
