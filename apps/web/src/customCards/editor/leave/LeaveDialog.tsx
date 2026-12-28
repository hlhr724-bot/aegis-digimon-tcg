import { SheetDialog } from "@/customCards/components/SheetDialog";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";

type Props = { isSaving: boolean; onStay: () => void; onLeave: () => void; onSave: () => void };

export function LeaveDialog({ isSaving, onStay, onLeave, onSave }: Props) {
  const { t } = useTranslation();
  return (
    <SheetDialog
      size="small"
      title={t("customCards.editor.leave.title")}
      onClose={onStay}
      footer={
        <>
          <Button variant="ghost" onClick={onStay}>
            {t("customCards.editor.leave.stay")}
          </Button>
          <Button variant="danger" disabled={isSaving} onClick={onLeave}>
            {t("customCards.editor.leave.leave")}
          </Button>
          <Button disabled={isSaving} onClick={onSave}>
            {t("customCards.editor.leave.save")}
          </Button>
        </>
      }
    >
      <p>{t("customCards.editor.leave.body")}</p>
    </SheetDialog>
  );
}
