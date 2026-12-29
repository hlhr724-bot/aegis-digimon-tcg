import { CustomClauseMatch } from "@aegis/shared/customCards/CustomClauseMatch";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import type { ClauseScript } from "#api/customCards/suggestion/ClauseScript";
import { findSimilarClauses } from "#api/customCards/suggestion/findSimilarClauses";
import { normalizeClauseText } from "#api/customCards/suggestion/normalizeClauseText";
import { placeInSection } from "#api/customCards/suggestion/placeInSection";
import { readGrantedEvolution } from "#api/customCards/suggestion/readGrantedEvolution";
import { readKeywordLine } from "#api/customCards/suggestion/readKeywordLine";
import { readRequirementLine } from "#api/customCards/suggestion/readRequirementLine";
import { readRuleLine } from "#api/customCards/suggestion/readRuleLine";
import type { SuggestionIndex } from "#api/customCards/suggestion/SuggestionIndex";

type Params = { index: SuggestionIndex; section: CustomTextSection; text: string; labels: readonly string[] };

export function findPrintedRule({ index, section, text, labels }: Params): ClauseScript | undefined {
  const isEffectText = section === CustomTextSection.EFFECT.value;
  const isInherited = section === CustomTextSection.INHERITED.value;
  if (!isEffectText && !isInherited) {
    return undefined;
  }
  const officialText = text.replace(
    /\[([^\]]*)\]/g,
    (printed, name: string) => `[${index.officialNames.get(name.trim().toLowerCase()) ?? printed.slice(1, -1)}]`,
  );
  const piece =
    readKeywordLine({ text: officialText, isInherited }) ??
    (isEffectText
      ? (readRequirementLine(officialText) ?? readGrantedEvolution(officialText) ?? readRuleLine(officialText))
      : undefined);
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
