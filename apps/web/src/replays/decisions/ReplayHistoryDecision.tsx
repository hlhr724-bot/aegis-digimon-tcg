import { getCardDisplayId } from "@/customCards/getCardDisplayId";
import { Icons } from "@/design/icons";
import type { LogList } from "@/game/log/LogEntry";
import { LogCardThumbnail } from "@/game/log/LogCardThumbnail";
import { useTranslation } from "@/i18n/useTranslation";
import type { ReplayDecisionLogEntry } from "@/replays/decisions/ReplayDecisionLogEntry";

type Props = { entry: ReplayDecisionLogEntry; expanded: boolean };

export function ReplayHistoryDecision({ entry, expanded }: Props) {
  const { t } = useTranslation();
  const { playerName, question, choices, fullEffect, notChosen, kind } = entry;
  const ordered = choices.ordered && choices.items.length > 1;
  return (
    <span className="replay-history__decision" data-kind={kind} data-expanded={expanded || undefined}>
      <strong className="replay-history__player">
        {t(ordered ? "replay.decision.choseOrder" : "replay.decision.chose", { name: playerName })}
      </strong>
      <ChoiceList items={choices.items} ordered={ordered} chosen />
      {notChosen.length ? (
        <>
          <span className="replay-history__not-chosen">{t("replay.decision.notChosen")}</span>
          <ChoiceList items={notChosen} />
        </>
      ) : null}
      <span className="replay-history__detail">{expanded && fullEffect ? fullEffect : question}</span>
    </span>
  );
}

type ChoiceListProps = { items: LogList["items"]; ordered?: boolean; chosen?: boolean };

function ChoiceList({ items, ordered, chosen }: ChoiceListProps) {
  return (
    <span className="replay-history__choices">
      {items.map(({ cardId, text, effect }, position) => (
        <span
          key={position}
          className="replay-history__choice"
          data-card={cardId ? true : undefined}
          data-chosen={chosen}
        >
          {ordered ? <span className="replay-history__order">{position + 1}</span> : null}
          {cardId ? <LogCardThumbnail cardId={cardId} /> : null}
          <span className="replay-history__choice-text">
            <strong>{text}</strong>
            {cardId ? <code>{getCardDisplayId(cardId)}</code> : null}
            {effect ? <span className="replay-history__choice-effect">{effect}</span> : null}
          </span>
          {chosen && !ordered ? <Icons.Check size={16} aria-hidden /> : null}
        </span>
      ))}
    </span>
  );
}
