import { useState } from "react";
import type { CustomBuildPayload } from "@aegis/shared/customCards/CustomBuildContracts";
import { customBuildStore } from "@/customCards/builds/customBuildStore";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { EmptyState } from "@/customCards/components/EmptyState";
import { SetIdentityRow } from "@/customCards/components/SetIdentityRow";
import { LabLink } from "@/customCards/lab/shared/LabLink";
import { LabSkeleton } from "@/customCards/lab/shared/LabSkeleton";
import { LoadFailure } from "@/customCards/lab/shared/LoadFailure";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import type { CustomRoomMode } from "@/customCards/play/CustomRoomInvite";
import { getDeckPlayModes } from "@/customCards/play/getDeckPlayModes";
import { PlayDeckList } from "@/customCards/play/PlayDeckList";
import { usePlayDecks } from "@/customCards/play/usePlayDecks";
import type { CustomMatchDeck } from "@/customCards/play/CustomMatchRequest";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";

type Props = Pick<CustomCardsScreenProps, "signedIn" | "navigate"> & {
  payload: CustomBuildPayload;
  code: string;
  preferredDeckId?: string;
  mode: CustomRoomMode;
  onJoin: (deck: CustomMatchDeck) => void;
  onLeave: () => void;
};

export function RoomDeckChoice({ payload, code, preferredDeckId, mode, signedIn, navigate, onJoin, onLeave }: Props) {
  const { t } = useTranslation();
  const { decks, isLoading, error, reload } = usePlayDecks({ payload, signedIn });
  const [choice, setChoice] = useState(() =>
    preferredDeckId ? { deckId: preferredDeckId, isShowcase: false } : undefined,
  );
  const selected = decks.find(
    ({ deckId, isShowcase, deck }) =>
      deckId === choice?.deckId &&
      isShowcase === choice.isShowcase &&
      getDeckPlayModes({ deck, payload }).includes(mode),
  );

  if (isLoading) {
    return <LabSkeleton shape="rows" />;
  }
  const hasPlayableDeck = decks.some(({ deck }) => getDeckPlayModes({ deck, payload }).includes(mode));
  return (
    <>
      <section className="lobby-setup">
        <SetIdentityRow
          locked
          name={payload.name}
          colors={customBuildStore.getSetIdentity(payload)?.colors ?? []}
          iconImageHash={customBuildStore.getSetIdentity(payload)?.iconImageHash}
          authorName={payload.authorName}
          build={payload}
        />
        {error ? (
          <LoadFailure title={t("customCards.play.decksFailed")} error={error} onRetry={() => void reload()} />
        ) : null}
        {decks.length > 0 ? (
          <PlayDeckList decks={decks} payload={payload} selected={selected} onSelect={setChoice} roomMode={mode} />
        ) : null}
        {hasPlayableDeck ? null : (
          <EmptyState
            compact
            title={t("customCards.join.noDeckTitle")}
            body={t(signedIn ? "customCards.join.noDeckBody" : "customCards.join.noDeckSignedOut")}
            actions={
              signedIn ? (
                <LabLink
                  className="cc-text-link"
                  route={customCardsRoutes.newDeck({
                    setId: payload.setId,
                    build: payload.build,
                    room: { code, mode },
                  })}
                  navigate={navigate}
                >
                  {t("customCards.action.buildDeck")}
                </LabLink>
              ) : null
            }
          />
        )}
      </section>
      <div className="cc-play-actions">
        <Button
          disabled={!selected}
          onClick={() => {
            if (selected) {
              const { name, deck } = selected;
              onJoin({ name, mainDeck: deck.mainDeck, eggDeck: deck.eggDeck });
            }
          }}
        >
          {t("customCards.join.join")}
        </Button>
        <Button variant="ghost" onClick={onLeave}>
          {t("customCards.join.leave")}
        </Button>
      </div>
    </>
  );
}
