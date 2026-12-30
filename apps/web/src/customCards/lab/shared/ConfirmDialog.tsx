import { SheetDialog } from "@/customCards/components/SheetDialog";
import { ActionError } from "@/customCards/lab/shared/ActionError";
import { useAction } from "@/customCards/lab/shared/useAction";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";

type Props = {
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => Promise<void>;
  onClose: () => void;
};

export function ConfirmDialog({ title, body, confirmLabel, cancelLabel, onConfirm, onClose }: Props) {
  const { isPending, error, run } = useAction();
  return (
    <SheetDialog
      size="small"
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button variant="danger" icon={Icons.Trash} disabled={isPending} onClick={() => void run(onConfirm)}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p>{body}</p>
      <ActionError error={error} />
    </SheetDialog>
  );
}
