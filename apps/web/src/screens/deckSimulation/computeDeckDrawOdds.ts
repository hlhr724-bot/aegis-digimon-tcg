import { getCardDefinition } from "@aegis/shared";
import { goldfishTurnCurve } from "@aegis/shared/decks/goldfish/goldfishTurnCurve";
import { countCurveLevels } from "@aegis/shared/decks/openingHand/countCurveLevels";
import { OPENING_HAND_SIZE } from "@aegis/shared/rules/OPENING_HAND_SIZE";
import { SECURITY_STACK_SIZE } from "@aegis/shared/rules/SECURITY_STACK_SIZE";
import { total, type CountMap } from "@/screens/deckCounts";

export const DRAW_ODDS_LAST_TURN = 6;
export const MAX_KEY_CARDS = 4;
const DEFAULT_MAX_COPIES = 4;
const ROOKIE_LEVEL = 3;

export type DeckDrawOddsRowKind = "card" | "any" | "combo" | "rookies";

export interface DeckDrawOddsRow {
  key: string;
  kind: DeckDrawOddsRowKind;
  cardId?: string;
  copies: number;
  curve: number[];
  curveWithOneMore?: number[];
}

function repeatCard(cardId: string, copies: number): string[] {
  return Array.from({ length: copies }, () => cardId);
}

function sumLevels(groups: readonly (readonly number[])[]): number[] {
  return groups[0]!.map((_, level) => groups.reduce((sum, group) => sum + group[level]!, 0));
}

interface ComputeDeckDrawOddsParams {
  main: CountMap;
  keyCardIds: readonly string[];
  goingFirst: boolean;
  mulligan: boolean;
}

export function computeDeckDrawOdds({ main, keyCardIds, goingFirst, mulligan }: ComputeDeckDrawOddsParams): {
  deckSize: number;
  rows: DeckDrawOddsRow[];
} {
  const deckSize = total(main);
  if (deckSize < OPENING_HAND_SIZE + SECURITY_STACK_SIZE) {
    return { deckSize, rows: [] };
  }
  const deckLevels = countCurveLevels(Object.entries(main).flatMap(([cardId, copies]) => repeatCard(cardId, copies)));
  const curveFor = (groups: number[][], levels = deckLevels) =>
    goldfishTurnCurve({ deckLevels: levels, groups, goingFirst, mulligan, lastTurn: DRAW_ODDS_LAST_TURN });
  const keyCards = keyCardIds
    .filter((cardId) => (main[cardId] ?? 0) > 0)
    .slice(0, MAX_KEY_CARDS)
    .map((cardId) => ({ cardId, copies: main[cardId]!, levels: countCurveLevels(repeatCard(cardId, main[cardId]!)) }));
  const curveWithOneMore = (cardId: string, copies: number) => {
    const otherLevels = sumLevels([deckLevels, ...keyCards.map((card) => card.levels.map((count) => -count))]);
    const replacedLevel = otherLevels.indexOf(Math.max(...otherLevels));
    const levels = sumLevels([deckLevels, countCurveLevels([cardId])]).map((count, level) =>
      level === replacedLevel ? count - 1 : count,
    );
    return curveFor([countCurveLevels(repeatCard(cardId, copies + 1))], levels);
  };
  const rows: DeckDrawOddsRow[] = keyCards.map(({ cardId, copies, levels }) => {
    const maxCopies = getCardDefinition(cardId)?.maxCountInDeck ?? DEFAULT_MAX_COPIES;
    const canAddCopy = copies < maxCopies && keyCards.reduce((sum, card) => sum + card.copies, 0) < deckSize;
    return {
      key: `card:${cardId}`,
      kind: "card",
      cardId,
      copies,
      curve: curveFor([levels]),
      ...(canAddCopy ? { curveWithOneMore: curveWithOneMore(cardId, copies) } : {}),
    };
  });
  if (keyCards.length > 1) {
    const keyLevels = keyCards.map((card) => card.levels);
    const keyCopies = keyCards.reduce((sum, card) => sum + card.copies, 0);
    rows.push(
      { key: "any", kind: "any", copies: keyCopies, curve: curveFor([sumLevels(keyLevels)]) },
      { key: "combo", kind: "combo", copies: keyCopies, curve: curveFor(keyLevels) },
    );
  }
  const rookies = deckLevels[ROOKIE_LEVEL]!;
  if (rookies > 0) {
    const rookieLevels = deckLevels.map((count, level) => (level === ROOKIE_LEVEL ? count : 0));
    rows.push({ key: "rookies", kind: "rookies", copies: rookies, curve: curveFor([rookieLevels]) });
  }
  return { deckSize, rows };
}
