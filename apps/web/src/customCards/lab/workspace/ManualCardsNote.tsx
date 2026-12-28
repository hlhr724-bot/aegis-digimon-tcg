import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { countManualCards } from "@/customCards/lab/workspace/countManualCards";
import { Icons } from "@/design/icons";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/lab/workspace/workspace.css";

type Props = { set: Pick<OwnCustomSet, "cards"> };

export function ManualCardsNote({ set }: Props) {
  const { t } = useTranslation();
  const count = countManualCards(set.cards);
  return count === 0 ? null : (
    <ul className="cc-check-list">
      <li>
        <Icons.Info size={18} />
        <div>
          <b>{t(count === 1 ? "cardLab.workspace.manualOne" : "cardLab.workspace.manualOther", { count })}</b>
          <span>{t("cardLab.workspace.manualHint")}</span>
        </div>
      </li>
    </ul>
  );
}
