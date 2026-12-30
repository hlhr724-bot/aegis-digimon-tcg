import { Icons } from "@/design/icons";
import { useTranslation } from "@/i18n/useTranslation";

type Props = { count: number; onOpen: () => void };

export function HandTrashButton({ count, onOpen }: Props) {
  const { t } = useTranslation();
  const label = t("game.counter.trash", { count });
  return (
    <button type="button" className="game-hand-trash" aria-label={label} title={label} onClick={onOpen}>
      <Icons.Trash size={16} aria-hidden="true" />
      {count}
    </button>
  );
}
