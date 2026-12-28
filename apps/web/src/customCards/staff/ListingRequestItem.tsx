import { useState } from "react";
import { CustomListingDecision } from "@aegis/shared/customCards/CustomListingDecision";
import type { CustomListingRequest } from "@aegis/shared/customCards/CustomModerationContracts";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import { ActionError } from "@/customCards/lab/shared/ActionError";
import { useAction } from "@/customCards/lab/shared/useAction";
import { StaffNoteField } from "@/customCards/staff/StaffNoteField";
import { StaffSetLink } from "@/customCards/staff/StaffSetLink";
import { Button } from "@/design/primitives";
import { relativeTime } from "@/i18n/relativeTime";
import { useTranslation } from "@/i18n/useTranslation";

type Props = { request: CustomListingRequest; onDecided: () => void };

export function ListingRequestItem({ request: { set, requestedAt }, onDecided }: Props) {
  const { t, locale } = useTranslation();
  const { isPending, error, run } = useAction();
  const [note, setNote] = useState("");
  const { cardCount } = set.latestBuild;

  const decide = (decision: CustomListingDecision) =>
    run(async () => {
      await customCardsApi.decideListing({
        setId: set.setId,
        request: { decision, ...(note.trim() && { note: note.trim() }) },
      });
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
        <Button size="sm" disabled={isPending} onClick={() => void decide(CustomListingDecision.APPROVE.value)}>
          {t("customCards.staff.listing.approve")}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={isPending}
          onClick={() => void decide(CustomListingDecision.REJECT.value)}
        >
          {t("customCards.staff.listing.decline")}
        </Button>
      </div>
    </>
  );
}
