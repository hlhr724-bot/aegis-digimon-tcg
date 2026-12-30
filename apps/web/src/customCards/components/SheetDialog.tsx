import { useId, type ReactNode } from "react";
import { Icons } from "@/design/icons";
import { Dialog } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/components/sheetDialog.css";

type Props = {
  title: string;
  eyebrow?: string;
  size?: "small" | "medium" | "large";
  footer?: ReactNode;
  closeOnBackdrop?: boolean;
  onClose: () => void;
  children: ReactNode;
};

export function SheetDialog({
  title,
  eyebrow,
  size = "medium",
  footer,
  closeOnBackdrop = true,
  onClose,
  children,
}: Props) {
  const { t } = useTranslation();
  const titleId = useId();
  return (
    <Dialog
      className={`cc-sheet cc-sheet--${size}`}
      labelledBy={titleId}
      onClose={onClose}
      closeOnBackdrop={closeOnBackdrop}
    >
      <header className="aegis-dialog__header cc-sheet__header">
        <div>
          {eyebrow ? <span className="aegis-dialog__eyebrow">{eyebrow}</span> : null}
          <h2 id={titleId}>{title}</h2>
        </div>
        <button
          type="button"
          className="aegis-dialog__close"
          aria-label={t("customCards.action.close")}
          onClick={onClose}
        >
          <Icons.X size={20} />
        </button>
      </header>
      <div className="cc-sheet__body">{children}</div>
      {footer ? <footer className="cc-sheet__footer">{footer}</footer> : null}
    </Dialog>
  );
}
