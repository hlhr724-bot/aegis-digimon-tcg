import type { LogList } from "@/game/log/LogEntry";
import { CardLinkedText } from "@/game/cardLinks";
import { LogCardThumbnail } from "@/game/log/LogCardThumbnail";

type Props = { list: LogList; highlight?: string; onOpenCard?: (cardId: string) => void };

export function LogEntryList({ list, highlight, onOpenCard }: Props) {
  const ListTag = list.ordered ? "ol" : "ul";
  return (
    <ListTag className="play-log__answers">
      {list.items.map((item, position) => (
        <li key={`${position}-${item.text}`}>
          {item.cardId ? <LogCardThumbnail cardId={item.cardId} onOpenCard={onOpenCard} /> : null}
          <span>
            <CardLinkedText
              text={item.text}
              cardIds={item.cardId ? [item.cardId] : undefined}
              highlight={highlight}
              onOpenCard={onOpenCard}
            />
            {item.effect ? ` — ${item.effect}` : null}
          </span>
        </li>
      ))}
    </ListTag>
  );
}
