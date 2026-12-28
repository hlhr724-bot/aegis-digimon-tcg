import { EmptyState } from "@/customCards/components/EmptyState";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { OwnLab } from "@/customCards/lab/mine/OwnLab";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";

export function MySetsScreen({ signedIn, onSignIn, navigate }: CustomCardsScreenProps) {
  const { t } = useTranslation();
  if (signedIn) {
    return <OwnLab navigate={navigate} />;
  }
  return (
    <EmptyState
      title={t("cardLab.mine.signInTitle")}
      body={t("customCards.notice.signIn")}
      actions={
        <Button icon={Icons.LogIn} onClick={onSignIn}>
          {t("customCards.action.signIn")}
        </Button>
      }
    />
  );
}
