import { useEffect, useState, type RefObject } from "react";
import { Icons } from "@/design/icons";
import { useDismissOnOutsidePress } from "@/game/chat/useDismissOnOutsidePress";
import { useTranslation } from "@/i18n";

const LEARNED_KEY = "aegis.hand-size.learned";

export type HandSizeControl = { expanded: boolean; onToggle: () => void; onDismiss: () => void };

type Props = HandSizeControl & {
  dockRef: RefObject<HTMLElement | null>;
  hasCards: boolean;
  trashCount: number;
  onOpenTrash?: () => void;
};

function readLearned(): boolean {
  try {
    return localStorage.getItem(LEARNED_KEY) === "true";
  } catch {
    return false;
  }
}

function rememberLearned(): void {
  try {
    localStorage.setItem(LEARNED_KEY, "true");
  } catch {
    return;
  }
}

export function HandSizeToggle({ expanded, onToggle, onDismiss, dockRef, hasCards, trashCount, onOpenTrash }: Props) {
  const { t } = useTranslation();
  const [learned, setLearned] = useState(readLearned);
  useDismissOnOutsidePress(dockRef, null, onDismiss);
  useEffect(() => {
    if (!expanded) return;
    setLearned(true);
    rememberLearned();
  }, [expanded]);
  const label = t(expanded ? "game.handSize.shrink" : "game.handSize.enlarge");
  return (
    <>
      {hasCards && !expanded && !learned ? (
        <button type="button" className="game-hand-hint" onClick={onToggle}>
          {t("game.handSize.hint")}
        </button>
      ) : null}
      <button
        type="button"
        className="game-hand-size"
        aria-label={label}
        title={label}
        aria-expanded={expanded}
        onClick={onToggle}
      >
        {expanded ? (
          <Icons.ChevronDown size={16} aria-hidden="true" />
        ) : (
          <Icons.Maximize size={16} aria-hidden="true" />
        )}
      </button>
      {expanded && onOpenTrash ? (
        <button
          type="button"
          className="game-hand-trash"
          aria-label={t("game.counter.trash", { count: trashCount })}
          title={t("game.yourTrash")}
          onClick={onOpenTrash}
        >
          <Icons.Trash size={16} aria-hidden="true" />
          {trashCount}
        </button>
      ) : null}
    </>
  );
}
