import { useEffect, useRef } from "react";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/effects/effects.css";

type Props = { isRemoval: boolean; onUndo: () => void };

export function SentenceChangeNotice({ isRemoval, onUndo }: Props) {
  const { t } = useTranslation();
  const noticeRef = useRef<HTMLDivElement>(null);
  const message = t(isRemoval ? "customCards.editor.clause.removed" : "customCards.editor.clause.replaced");
  useEffect(() => noticeRef.current?.focus(), []);
  return (
    <div ref={noticeRef} className="cc-change-notice" role="group" aria-label={message} tabIndex={-1}>
      <Icons.Check size={16} />
      <span>{message}</span>
      <Button variant="secondary" size="sm" onClick={onUndo}>
        {t("customCards.editor.clause.undoChange")}
      </Button>
    </div>
  );
}
