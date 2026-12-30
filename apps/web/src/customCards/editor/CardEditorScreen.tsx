import { useCallback, useState } from "react";
import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import { EmptyState } from "@/customCards/components/EmptyState";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { CardEditor } from "@/customCards/editor/CardEditor";
import { BackLink } from "@/customCards/lab/shared/BackLink";
import { hasCustomCardsError } from "@/customCards/lab/shared/hasCustomCardsError";
import { LabSkeleton } from "@/customCards/lab/shared/LabSkeleton";
import { LoadFailure } from "@/customCards/lab/shared/LoadFailure";
import { useRequest } from "@/customCards/lab/shared/useRequest";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/design/pageHeader.css";
import "@/customCards/editor/cardEditor.css";

type Props = CustomCardsScreenProps & { setId: string; cardNumber?: number };

function CardLoader({ setId, cardNumber, navigate }: Pick<Props, "setId" | "cardNumber" | "navigate">) {
  const { t } = useTranslation();
  const [session, setSession] = useState(0);
  const [currentNumber, setCurrentNumber] = useState(cardNumber);
  const loadSet = useCallback(() => customCardsApi.getMySet({ setId }), [setId]);
  const { value: set, error, reload, replace } = useRequest(loadSet);
  const isSetMissing = hasCustomCardsError({ error, code: CustomCardsError.SET_NOT_FOUND.value });
  const isCardMissing =
    set !== undefined && cardNumber !== undefined && !set.cards.some((card) => card.cardNumber === currentNumber);

  if (isSetMissing || isCardMissing) {
    const route = isSetMissing ? customCardsRoutes.cardLab() : customCardsRoutes.setWorkspace({ setId });
    return (
      <EmptyState
        title={t(isSetMissing ? "customCards.editor.missing.set" : "customCards.editor.missing.card")}
        body={t("customCards.editor.missing.body")}
        actions={
          <Button variant="secondary" onClick={() => navigate(route)}>
            {t(isSetMissing ? "customCards.name.cardLab" : "customCards.editor.check.backToSet")}
          </Button>
        }
      />
    );
  }
  if (set === undefined) {
    return error === undefined ? (
      <LabSkeleton shape="page" />
    ) : (
      <>
        <BackLink
          route={customCardsRoutes.setWorkspace({ setId })}
          label={t("customCards.editor.check.backToSet")}
          navigate={navigate}
        />
        <LoadFailure title={t("customCards.editor.missing.load")} error={error} onRetry={() => void reload()} />
      </>
    );
  }
  return (
    <CardEditor
      key={session}
      set={set}
      cardNumber={cardNumber}
      navigate={navigate}
      onSetChanged={(changed, savedNumber) => {
        setCurrentNumber(savedNumber);
        replace(changed);
      }}
      onNewCard={() => {
        setSession((current) => current + 1);
        navigate(customCardsRoutes.newCard({ setId }));
      }}
    />
  );
}

export function CardEditorScreen({ setId, cardNumber, signedIn, onSignIn, navigate }: Props) {
  const { t } = useTranslation();
  return (
    <main className="aegis-page cc-editor-page">
      <div className="aegis-page__wrap">
        {signedIn ? (
          <CardLoader setId={setId} cardNumber={cardNumber} navigate={navigate} />
        ) : (
          <EmptyState
            title={t("customCards.editor.missing.signIn")}
            body={t("customCards.notice.signIn")}
            actions={
              <Button icon={Icons.LogIn} onClick={onSignIn}>
                {t("customCards.action.signIn")}
              </Button>
            }
          />
        )}
      </div>
    </main>
  );
}
