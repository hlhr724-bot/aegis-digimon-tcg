import { useCallback } from "react";
import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import { EmptyState } from "@/customCards/components/EmptyState";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { BackLink } from "@/customCards/lab/shared/BackLink";
import { hasCustomCardsError } from "@/customCards/lab/shared/hasCustomCardsError";
import { LabSkeleton } from "@/customCards/lab/shared/LabSkeleton";
import { LoadFailure } from "@/customCards/lab/shared/LoadFailure";
import { useRequest } from "@/customCards/lab/shared/useRequest";
import { SetWorkspace } from "@/customCards/lab/workspace/SetWorkspace";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/lab/shared/lab.css";

type Props = CustomCardsScreenProps & { setId: string };

function OwnSetLoader({ setId, navigate }: Pick<Props, "setId" | "navigate">) {
  const { t } = useTranslation();
  const loadSet = useCallback(() => customCardsApi.getMySet({ setId }), [setId]);
  const { value: set, error, isLoading, reload, replace } = useRequest(loadSet);
  if (hasCustomCardsError({ error, code: CustomCardsError.SET_NOT_FOUND.value })) {
    return (
      <EmptyState
        title={t("cardLab.workspace.missingTitle")}
        body={t("cardLab.workspace.missingBody")}
        actions={
          <Button variant="secondary" onClick={() => navigate(customCardsRoutes.cardLab())}>
            {t("customCards.name.cardLab")}
          </Button>
        }
      />
    );
  }
  return (
    <>
      {error === undefined ? null : (
        <LoadFailure
          title={t(set ? "cardLab.refreshFailed" : "cardLab.loadFailed")}
          error={error}
          onRetry={() => void reload()}
        />
      )}
      {isLoading && !set ? <LabSkeleton shape="page" /> : null}
      {set ? <SetWorkspace set={set} navigate={navigate} onChanged={replace} onReload={reload} /> : null}
    </>
  );
}

export function SetWorkspaceScreen({ setId, signedIn, onSignIn, navigate }: Props) {
  const { t } = useTranslation();
  return (
    <main className="aegis-page cc-lab-page">
      <div className="aegis-page__wrap">
        <BackLink route={customCardsRoutes.cardLab()} label={t("customCards.name.cardLab")} navigate={navigate} />
        <div className="aegis-page__body">
          {signedIn ? (
            <OwnSetLoader setId={setId} navigate={navigate} />
          ) : (
            <EmptyState
              title={t("cardLab.mine.signInTitle")}
              body={t("customCards.notice.signIn")}
              actions={
                <Button icon={Icons.LogIn} onClick={onSignIn}>
                  {t("customCards.action.signIn")}
                </Button>
              }
            />
          )}
        </div>
      </div>
    </main>
  );
}
