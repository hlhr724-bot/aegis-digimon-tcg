import { customCardLimits } from "#shared/customCards/customCardLimits";
import { communityCardPatterns } from "#shared/customCards/import/communityCardPatterns";
import { normalizeCommunityCardText } from "#shared/customCards/import/normalizeCommunityCardText";

type Result = { cardTexts: string[]; unreadTexts: string[] };
type CostHeader = { index: number; end: number; isDual: boolean };
type OptionSideParams = { text: string; header: CostHeader; previous?: CostHeader; nextIndex: number };

const { dualCost, costHeaderLine, costlessHeaderLine, optionStart } = communityCardPatterns;
const printedLevel = /\bLv\.?\s*(?:\d|-)/;

export function splitCommunityCardTexts(text: string): Result | undefined {
  if (text.length > customCardLimits.pastedCardsTextMaxLength) {
    return undefined;
  }
  const normalized = normalizeCommunityCardText(text);
  const [leadingText = "", ...cardTexts] = splitAt({
    text: normalized,
    indexes: findCostHeaderIndexes(normalized),
  }).flatMap((part) =>
    splitAt({ text: part, indexes: [...part.matchAll(costlessHeaderLine)].map(({ index }) => index) }),
  );
  const isWithinLimit = (cardText: string) => cardText.length <= customCardLimits.pastedCardTextMaxLength;
  return {
    cardTexts: cardTexts.filter(isWithinLimit),
    unreadTexts: [leadingText, ...cardTexts.filter((cardText) => !isWithinLimit(cardText))].filter(Boolean),
  };
}

function splitAt({ text, indexes }: { text: string; indexes: number[] }): string[] {
  return [0, ...indexes].map((start, position) => text.slice(start, indexes[position]).trim());
}

function findCostHeaderIndexes(text: string): number[] {
  const headers: CostHeader[] = [...text.matchAll(costHeaderLine)].map((match) => ({
    index: match.index,
    end: match.index + match[0].length,
    isDual: match[1] === dualCost,
  }));
  return headers
    .filter(
      (header, position) =>
        !isOptionSide({
          text,
          header,
          previous: headers[position - 1],
          nextIndex: headers[position + 1]?.index ?? text.length,
        }),
    )
    .map(({ index }) => index);
}

function isOptionSide({ text, header, previous, nextIndex }: OptionSideParams): boolean {
  if (!previous?.isDual || header.isDual || header.index - previous.index > customCardLimits.pastedCardTextMaxLength) {
    return false;
  }
  const [headerArea = ""] = text.slice(header.end, nextIndex).split(/[[<＜]/, 1);
  return !printedLevel.test(headerArea) && !optionStart.test(text.slice(previous.end, header.index));
}
