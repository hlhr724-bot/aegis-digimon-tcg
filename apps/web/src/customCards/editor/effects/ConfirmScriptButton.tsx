import { useId } from "react";
import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { getConfirmationBlocker } from "@/customCards/editor/effects/getConfirmationBlocker";
import type { UsedScriptSuggestion } from "@/customCards/editor/effects/useScriptSuggestion";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/effects/effects.css";

type Props = {
  facts: CustomCardFacts;
  script?: CompiledCard;
  usedSuggestion: UsedScriptSuggestion;
  onConfirm: () => void;
};

export function ConfirmScriptButton({ facts, script, usedSuggestion, onConfirm }: Props) {
  const { t } = useTranslation();
  const reasonId = useId();
  const blocker = getConfirmationBlocker({ facts, script, usedSuggestion });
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
