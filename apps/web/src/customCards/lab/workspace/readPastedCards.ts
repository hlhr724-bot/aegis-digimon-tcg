import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { parseCommunityCardText } from "@aegis/shared/customCards/import/parseCommunityCardText";
import { splitCommunityCardTexts } from "@aegis/shared/customCards/import/splitCommunityCardTexts";
import { parseCustomCardFacts } from "@aegis/shared/customCards/parseCustomCardFacts";
import type { PastedCard } from "@/customCards/lab/workspace/PastedCard";

type Result = { cards: PastedCard[]; unreadLines: string[] };

export function readPastedCards(text: string): Result | undefined {
  const split = splitCommunityCardTexts(text);
  if (split === undefined) {
    return undefined;
  }
  const cards: PastedCard[] = [];
  const unreadTexts = [...split.unreadTexts];
  for (const cardText of split.cardTexts) {
    const read = parseCommunityCardText(cardText);
    if (read === undefined) {
      unreadTexts.push(cardText);
      continue;
    }
    const parsed = parseCustomCardFacts({ evoCosts: [], attributes: [], types: [], ...read.facts });
    cards.push({
      facts: read.facts,
      completeFacts: parsed.ok ? parsed.facts : undefined,
      missingFields: parsed.ok ? [] : parsed.problems.map(({ path }) => path[0] as keyof CustomCardFacts),
      unplacedLines: read.unplacedLines,
    });
  }
  return {
    cards,
    unreadLines: unreadTexts.flatMap((unread) => unread.split("\n")).filter((line) => line.trim() !== ""),
  };
}
