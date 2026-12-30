import { EmptyState } from "@/customCards/components/EmptyState";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { OwnLab } from "@/customCards/lab/mine/OwnLab";
import { BackLink } from "@/customCards/lab/shared/BackLink";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import { Icons } from "@/design/icons";
import { PageHeader } from "@/design/PageHeader";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/lab/shared/lab.css";

export function CardLabScreen({ signedIn, onSignIn, navigate }: CustomCardsScreenProps) {
  const { t } = useTranslation();
  return (
    <main className="aegis-page cc-lab-page" data-my-lab={signedIn || undefined}>
      <div className="aegis-page__wrap">
        {signedIn ? null : (
          <BackLink
            route={customCardsRoutes.browseSets()}
            label={t("customCards.name.browseSets")}
            navigate={navigate}
          />
        )}
        <div className="aegis-page__body">
          {signedIn ? (
            <OwnLab navigate={navigate} />
          ) : (
            <>
              <PageHeader title={t("customCards.name.cardLab")} />
              <EmptyState
                title={t("cardLab.mine.signInTitle")}
                body={t("customCards.notice.signIn")}
                actions={
                  <Button icon={Icons.LogIn} onClick={onSignIn}>
                    {t("customCards.action.signIn")}
                  </Button>
                }
              />
            </>
          )}
        </div>
      </div>
    </main>
  );
}
