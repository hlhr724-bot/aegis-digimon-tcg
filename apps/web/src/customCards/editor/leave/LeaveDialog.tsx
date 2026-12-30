import { SheetDialog } from "@/customCards/components/SheetDialog";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/leave/leaveDialog.css";

type Props = { isSaving: boolean; onStay: () => void; onLeave: () => void; onSave: () => void };

export function LeaveDialog({ isSaving, onStay, onLeave, onSave }: Props) {
  const { t } = useTranslation();
  return (
    <SheetDialog
      size="small"
      title={t("customCards.editor.leave.title")}
      onClose={onStay}
      footer={
        <div className="cc-leave-actions">
          <Button disabled={isSaving} onClick={onSave}>
            {t("customCards.editor.leave.save")}
          </Button>
          <Button variant="danger" disabled={isSaving} onClick={onLeave}>
            {t("customCards.editor.leave.leave")}
          </Button>
          <Button variant="ghost" onClick={onStay}>
            {t("customCards.editor.leave.stay")}
          </Button>
        </div>
      }
    >
      <p>{t("customCards.editor.leave.body")}</p>
    </SheetDialog>
  );
}
