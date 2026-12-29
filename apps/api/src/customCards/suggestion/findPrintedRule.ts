import { CustomClauseMatch } from "@aegis/shared/customCards/CustomClauseMatch";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import type { ClauseScript } from "#api/customCards/suggestion/ClauseScript";
import { findSimilarClauses } from "#api/customCards/suggestion/findSimilarClauses";
import { normalizeClauseText } from "#api/customCards/suggestion/normalizeClauseText";
import { placeInSection } from "#api/customCards/suggestion/placeInSection";
import { normalizePrintedNames } from "#api/customCards/suggestion/normalizePrintedNames";
import { readKeywordLine } from "#api/customCards/suggestion/readKeywordLine";
import { readPrintedRequirement } from "#api/customCards/suggestion/readPrintedRequirement";
import { readRuleLine } from "#api/customCards/suggestion/readRuleLine";
import type { SuggestionIndex } from "#api/customCards/suggestion/SuggestionIndex";

type Params = { index: SuggestionIndex; section: CustomTextSection; text: string; labels: readonly string[] };

export function findPrintedRule({ index, section, text, labels }: Params): ClauseScript | undefined {
  const isEffectText = section === CustomTextSection.EFFECT.value;
  const isInherited = section === CustomTextSection.INHERITED.value;
  if (!isEffectText && !isInherited) {
    return undefined;
  }
  const officialText = normalizePrintedNames({ text, officialNames: index.officialNames });
  const piece =
    readKeywordLine({ text: officialText, isInherited }) ??
    (isEffectText ? (readPrintedRequirement(officialText) ?? readRuleLine(officialText)) : undefined);
  if (piece === undefined) {
    return undefined;
  }
  const [closest] = findSimilarClauses({ index, text, labels });
  const isOfficial = closest !== undefined && normalizeWording(closest.text) === normalizeWording(text);
  return {
    match: (isOfficial ? CustomClauseMatch.EXACT : CustomClauseMatch.ADAPTED).value,
    piece: placeInSection({ piece, section }),
    cardIds: closest?.cardIds ?? [],
  };
}

function normalizeWording(text: string): string {
  return normalizeClauseText(text).toLowerCase();
}
