import { SheetDialog } from "@/customCards/components/SheetDialog";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";

type Props = { onSignIn: () => void; onClose: () => void };

export function SignInDialog({ onSignIn, onClose }: Props) {
  const { t } = useTranslation();
  return (
    <SheetDialog
      size="small"
      title={t("cardLab.signInTitle")}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t("customCards.action.cancel")}
          </Button>
          <Button icon={Icons.LogIn} onClick={onSignIn}>
            {t("customCards.action.signIn")}
          </Button>
        </>
      }
    >
      <p>{t("customCards.notice.signIn")}</p>
    </SheetDialog>
  );
}
