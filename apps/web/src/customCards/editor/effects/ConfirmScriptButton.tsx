import type { CustomScriptSuggestion } from "@aegis/shared/customCards/CustomScriptSuggestionContracts";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { getSentenceRows } from "@/customCards/editor/effects/getSentenceRows";
import { hasScriptBehavior } from "@/customCards/editor/effects/hasScriptBehavior";
import { isSentenceCovered } from "@/customCards/editor/effects/isSentenceCovered";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";

type Props = { script?: CompiledCard; suggestion?: CustomScriptSuggestion; onConfirm: () => void };

export function ConfirmScriptButton({ script, suggestion, onConfirm }: Props) {
  const { t } = useTranslation();
  const isComplete = getSentenceRows({ suggestion, script }).every(({ rows }) => rows.every(isSentenceCovered));
  return (
    <Button icon={Icons.Check} disabled={!script || !hasScriptBehavior(script)} onClick={onConfirm}>
      {t(isComplete ? "customCards.editor.confirm.action" : "customCards.editor.confirm.skipAction")}
    </Button>
  );
}
