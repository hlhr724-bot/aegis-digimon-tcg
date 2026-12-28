import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { BlockerList } from "@/customCards/lab/workspace/BlockerList";
import { ManualCardsNote } from "@/customCards/lab/workspace/ManualCardsNote";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/lab/workspace/workspace.css";

type Props = Pick<CustomCardsScreenProps, "navigate"> & { set: OwnCustomSet; onSeeAll: () => void };

const SHOWN_BLOCKER_COUNT = 4;

export function ReadyPanel({ set, navigate, onSeeAll }: Props) {
  const { t } = useTranslation();
  const { publishBlockers: blockers } = set;
  const count = blockers.length;
  return (
    <section className="cc-ready-panel" data-ready={count === 0 || undefined}>
      <h2>
        {count === 0 ? <Icons.CircleCheck size={18} /> : <Icons.CircleAlert size={18} />}
        {count === 0
          ? t("cardLab.workspace.ready")
          : t(count === 1 ? "cardLab.workspace.fixOne" : "cardLab.workspace.fixOther", { count })}
      </h2>
      {count > 0 ? (
        <BlockerList set={set} blockers={blockers.slice(0, SHOWN_BLOCKER_COUNT)} navigate={navigate} />
      ) : null}
      {count > SHOWN_BLOCKER_COUNT ? (
        <Button variant="ghost" size="sm" onClick={onSeeAll}>
          {t("cardLab.workspace.seeAll", { count })}
        </Button>
      ) : null}
      <ManualCardsNote set={set} />
    </section>
  );
}
