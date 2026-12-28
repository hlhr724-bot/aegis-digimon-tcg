import { useCallback, useId, useState } from "react";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { EmptyState } from "@/customCards/components/EmptyState";
import { FanMadeNotice } from "@/customCards/components/FanMadeNotice";
import { LabLink } from "@/customCards/lab/shared/LabLink";
import { LabSkeleton } from "@/customCards/lab/shared/LabSkeleton";
import { LoadFailure } from "@/customCards/lab/shared/LoadFailure";
import { useRequest } from "@/customCards/lab/shared/useRequest";
import type { CustomPlayTarget } from "@/customCards/navigation/CustomCardsRoute";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import type { CustomMatchRequest } from "@/customCards/play/CustomMatchRequest";
import { JoinRoomForm } from "@/customCards/play/JoinRoomForm";
import { loadPlaySets } from "@/customCards/play/loadPlaySets";
import { PlaySetSetup } from "@/customCards/play/PlaySetSetup";
import { Alert, Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/play/customPlay.css";
import "@/screens/lobby.css";

type Props = CustomCardsScreenProps & {
  target: CustomPlayTarget;
  onStartMatch: (request: CustomMatchRequest) => void;
};

export function CustomPlayHub({ target, signedIn, onSignIn, navigate, onStartMatch }: Props) {
  const { t } = useTranslation();
  const setSelectId = useId();
  const loadSets = useCallback(() => loadPlaySets({ signedIn }), [signedIn]);
  const { value: sets, error, reload } = useRequest(loadSets);
  const [chosenSetId, setChosenSetId] = useState(target.setId);

  if (!sets) {
    return error ? (
      <LoadFailure title={t("customCards.play.setsFailed")} error={error} onRetry={() => void reload()} />
    ) : (
      <LabSkeleton shape="rows" />
    );
  }
  const allSets = [...sets.library, ...sets.own, ...sets.listed];
  const setId = chosenSetId ?? sets.library[0]?.setId ?? sets.own[0]?.setId ?? sets.listed[0]?.setId;
  const isKnownSet = allSets.some((set) => set.setId === setId);
  const groups = [
    { label: t("customCards.play.library"), sets: sets.library },
    { label: t("cardLab.browse.yours"), sets: sets.own },
    { label: t("customCards.play.listed"), sets: sets.listed },
  ].filter((group) => group.sets.length > 0);
  const labLinks = (
    <>
      <LabLink className="cc-text-link" route={customCardsRoutes.browseSets()} navigate={navigate}>
        {t("customCards.name.browseSets")}
      </LabLink>
      <LabLink className="cc-text-link" route={customCardsRoutes.cardLab()} navigate={navigate}>
        {t("customCards.name.cardLab")}
      </LabLink>
    </>
  );

  return (
    <div className="lobby-content">
      <div className="cc-play-intro">
        <FanMadeNotice />
        <p>{t("customCards.play.rules")}</p>
      </div>
      {setId === undefined ? (
        <EmptyState
          compact
          title={t(signedIn ? "customCards.play.noSetTitle" : "customCards.play.signedOutTitle")}
          body={t(signedIn ? "customCards.play.noSetBody" : "customCards.play.signedOutBody")}
          actions={labLinks}
        />
      ) : null}
      {setId !== undefined || groups.length > 0 ? (
        <div className="cc-play-set">
          <div className="aegis-field">
            <label className="aegis-field__label" htmlFor={setSelectId}>
              {t("customCards.play.set")}
            </label>
            <select
              id={setSelectId}
              className="aegis-field__control"
              value={setId ?? ""}
              onChange={(event) => setChosenSetId(event.target.value)}
            >
              {isKnownSet ? null : (
                <option value={setId ?? ""} disabled={setId === undefined}>
                  {t(setId === undefined ? "customCards.play.chooseSet" : "customCards.play.sharedSet")}
                </option>
              )}
              {groups.map((group) => (
                <optgroup key={group.label} label={group.label}>
                  {group.sets.map((set) => (
                    <option key={set.setId} value={set.setId}>
                      {set.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
          {setId === undefined ? null : labLinks}
        </div>
      ) : null}
      {signedIn ? null : (
        <Alert>
          <p>{t("customCards.play.signIn")}</p>
          <Button size="sm" variant="secondary" onClick={onSignIn}>
            {t("customCards.action.signIn")}
          </Button>
        </Alert>
      )}
      {setId === undefined ? null : (
        <PlaySetSetup
          key={setId}
          setId={setId}
          isOwn={sets.own.some((set) => set.setId === setId)}
          target={setId === target.setId ? target : { ...target, setId, deckId: undefined, build: undefined }}
          signedIn={signedIn}
          navigate={navigate}
          onStartMatch={onStartMatch}
        />
      )}
      <JoinRoomForm navigate={navigate} />
    </div>
  );
}
