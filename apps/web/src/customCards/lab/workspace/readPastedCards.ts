import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { parseCommunityCardText } from "@aegis/shared/customCards/import/parseCommunityCardText";
import { splitCommunityCardTexts } from "@aegis/shared/customCards/import/splitCommunityCardTexts";
import { parseCustomCardFacts } from "@aegis/shared/customCards/parseCustomCardFacts";
import type { PastedCard } from "@/customCards/lab/workspace/PastedCard";

type Result = { cards: PastedCard[]; unreadLines: string[]; remainingTexts: string[] };

export function readPastedCards(text: string): Result | undefined {
  const split = splitCommunityCardTexts(text);
  if (split === undefined) {
    return undefined;
  }
  const cards: PastedCard[] = [];
  const nameCounts = new Map<string, number>();
  const unreadTexts = [...split.unreadTexts];
  const problemTexts: string[] = [];
  for (const cardText of split.cardTexts) {
    const read = parseCommunityCardText(cardText);
    if (read === undefined) {
      unreadTexts.push(cardText);
      continue;
    }
    const parsed = parseCustomCardFacts({ evoCosts: [], attributes: [], types: [], ...read.facts });
    if (!parsed.ok) {
      problemTexts.push(cardText);
    }
    const { name = "" } = read.facts;
    const nameCount = (nameCounts.get(name) ?? 0) + 1;
    nameCounts.set(name, nameCount);
    cards.push({
      key: `${nameCount} ${name}`,
      facts: read.facts,
      completeFacts: parsed.ok ? parsed.facts : undefined,
      missingFields: parsed.ok ? [] : parsed.problems.map(({ path }) => path[0] as keyof CustomCardFacts),
      unplacedLines: read.unplacedLines,
    });
  }
  return {
    cards: cards.sort((first, second) => Number(!!first.completeFacts) - Number(!!second.completeFacts)),
    unreadLines: unreadTexts.flatMap((unread) => unread.split("\n")).filter((line) => line.trim() !== ""),
    remainingTexts: problemTexts.length > 0 ? [...unreadTexts, ...problemTexts] : [],
  };
}
