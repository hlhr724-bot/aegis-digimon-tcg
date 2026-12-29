import { useId } from "react";
import type { ConfirmationBlocker } from "@/customCards/editor/effects/getConfirmationBlocker";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/effects/effects.css";

export type ScriptConfirmation = {
  blocker: ConfirmationBlocker | undefined;
  onConfirm: () => void;
};

export function ConfirmScriptButton({ blocker, onConfirm }: ScriptConfirmation) {
  const { t } = useTranslation();
  const reasonId = useId();
  return (
    <div className="cc-confirm">
      <Button
        icon={Icons.Check}
        disabled={blocker !== undefined}
        aria-describedby={blocker ? reasonId : undefined}
        onClick={onConfirm}
      >
        {t("customCards.editor.confirm.action")}
      </Button>
      {blocker ? <small id={reasonId}>{t(blocker.reasonKey, { left: blocker.left })}</small> : null}
    </div>
  );
}
