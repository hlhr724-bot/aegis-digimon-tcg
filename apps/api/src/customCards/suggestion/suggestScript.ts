import { setImmediate } from "node:timers/promises";
import { customScriptGrammar } from "@aegis/shared/customCards/script/customScriptGrammar";
import type { ScriptNumberRange } from "@aegis/shared/customCards/script/ScriptGrammar";
import { scriptRequirementKeys } from "@aegis/shared/customCards/ScriptRequirementKey";
import { addPrintedDigivolutionCost } from "@aegis/shared/customCards/addPrintedDigivolutionCost";
import { CustomClauseMatch } from "@aegis/shared/customCards/CustomClauseMatch";
import type {
  CustomScriptSuggestion,
  SuggestCustomScriptRequest,
  SuggestedClause,
} from "@aegis/shared/customCards/CustomScriptSuggestionContracts";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import type { CustomScriptRules } from "@aegis/shared/customCards/script/CustomScriptRules";
import { formatCustomScript } from "@aegis/shared/customCards/script/formatCustomScript";
import { validateCustomScript } from "@aegis/shared/customCards/script/validateCustomScript";
import { addKeywordTimingLabels } from "#api/customCards/suggestion/addKeywordTimingLabels";
import type { CardTextClause } from "#api/customCards/suggestion/CardTextClause";
import type { ClauseScript } from "#api/customCards/suggestion/ClauseScript";
import { combineScriptPieces } from "#api/customCards/suggestion/combineScriptPieces";
import { findAdaptedScript } from "#api/customCards/suggestion/findAdaptedScript";
import { findAssembledScript } from "#api/customCards/suggestion/findAssembledScript";
import { findClauseScript } from "#api/customCards/suggestion/findClauseScript";
import { findCombinedScript } from "#api/customCards/suggestion/findCombinedScript";
import { findPrintedRule } from "#api/customCards/suggestion/findPrintedRule";
import { findSetReference } from "#api/customCards/suggestion/findSetReference";
import { findSimilarClauses } from "#api/customCards/suggestion/findSimilarClauses";
import { nameSetTokens } from "#api/customCards/suggestion/nameSetTokens";
import { readsWholeClause } from "#api/customCards/suggestion/readsWholeClause";
import { readRequirementLine } from "#api/customCards/suggestion/readRequirementLine";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";
import { splitCardText } from "#api/customCards/suggestion/splitCardText";
import type { SuggestionIndex } from "#api/customCards/suggestion/SuggestionIndex";
import { suggestionLimits } from "#api/customCards/suggestion/suggestionLimits";

type Params = { index: SuggestionIndex; request: SuggestCustomScriptRequest; rules?: CustomScriptRules };
type ClauseParams = Pick<Params, "index" | "rules"> &
  Pick<SuggestedClause, "section" | "text"> &
  Pick<CardTextClause, "labels">;
type ScriptedClause = { clause: SuggestedClause; piece?: ScriptPiece };

export async function suggestScript({ index, request, rules }: Params): Promise<CustomScriptSuggestion> {
  const hasOptionSide = Boolean(request.optionEffectText?.trim());
  const printed = Object.values(CustomTextSection).flatMap(({ value: section, textKey }) => {
    const sectionText = request[textKey] ?? "";
    return splitCardText(rules?.isKeywordBody ? addKeywordTimingLabels(sectionText) : sectionText).map(
      ({ text, labels }) => ({ section, text, labels }),
    );
  });
  const scripted: ScriptedClause[] = [];
  for (const [position, { section, text, labels }] of printed.entries()) {
    if (position >= suggestionLimits.clausesMax) {
      scripted.push({ clause: createUnreadClause({ section, text }) });
      continue;
    }
    await setImmediate();
    const suggested = suggestClause({ index, rules, section, text, labels });
    scripted.push(
      (hasOptionSide && isMisplacedMain({ section, piece: suggested.piece })) ||
        (rules?.isKeywordBody && suggested.piece && !isKeywordPiece(suggested.piece))
        ? { clause: withoutScript(suggested.clause) }
        : suggested,
    );
  }
  const pieces = scripted.flatMap(({ piece }) => piece ?? []);
  const keptPieces = new Set(pieces.slice(0, countPiecesThatFit(pieces)));
  const clauses = scripted.map(({ clause, piece }) =>
    piece === undefined || keptPieces.has(piece) ? clause : withoutScript(clause),
  );
  return {
    script: keptPieces.size > 0 ? formatCustomScript(combineScriptPieces([...keptPieces])) : null,
    clauses,
    isComplete: scripted.length > 0 && keptPieces.size === scripted.length,
  };
}

function isKeywordPiece(piece: ScriptPiece): boolean {
  return validateCustomScript(combineScriptPieces([piece]), { isKeywordBody: true }).isValid;
}

function isMisplacedMain({ section, piece }: { section: CustomTextSection; piece?: ScriptPiece }): boolean {
  return (
    section !== CustomTextSection.OPTION.value && piece?.effects.some(({ trigger }) => trigger === "Main") === true
  );
}

function suggestClause({ index, rules, section, text, labels }: ClauseParams): ScriptedClause {
  const findClause = (sentence: string) => {
    const withTokens = (found: ClauseScript) => ({
      ...found,
      piece: nameSetTokens({ piece: found.piece, tokenNames: rules?.tokenNames }),
    });
    const isUsable = (found: ClauseScript) =>
      canCombine([withTokens(found).piece]) && readsWholeClause({ found, text: sentence, reminders: index.reminders });
    for (const find of [findClauseScript, findValidCombination, findAdaptedScript]) {
      const found = find({ index, section, text: sentence, isUsable });
      if (found !== undefined && isUsable(found)) {
        return withTokens(found);
      }
    }
    return undefined;
  };
  const found =
    (rules && findSetReference({ text, section, rules, findClause })) ??
    findValidPrintedRule({ index, section, text, labels }) ??
    findClause(text);
  if (found !== undefined) {
    const { match, piece } = found;
    const requirements = scriptRequirementKeys.flatMap((key) => {
      const count = piece[key]?.length;
      return count ? [[key, count]] : [];
    });
    const clause = {
      ...(requirements.length > 0 && { requirementCounts: Object.fromEntries(requirements) }),
      section,
      text,
      match,
      effectCount: piece.effects.length,
      cardIds: found.cardIds.slice(0, suggestionLimits.cardIdsMax),
      similar: [],
    };
    return canCombine([piece]) ? { clause, piece } : { clause: withoutScript(clause) };
  }
  const similar = findSimilarClauses({ index, section, text, labels });
  const match = (similar.length > 0 ? CustomClauseMatch.SIMILAR : CustomClauseMatch.NONE).value;
  const digivolutionCostRange = section === CustomTextSection.EFFECT.value && getMissingCostRange(text);
  return {
    clause: {
      section,
      text,
      match,
      effectCount: 0,
      cardIds: [],
      similar,
      ...(digivolutionCostRange && { digivolutionCostRange }),
    },
  };
}

function getMissingCostRange(text: string): ScriptNumberRange | undefined {
  if (!/^\(?\s*\[(?:(?:dna )?digivol(?:ve|ution)|app fusion)\]/i.test(text) || /:\s*cost\b/i.test(text)) {
    return undefined;
  }
  const requirement = readRequirementLine(addPrintedDigivolutionCost({ text, cost: 0 }));
  if (!requirement || !canCombine([requirement])) {
    return undefined;
  }
  const key = scriptRequirementKeys.find((name) => requirement[name] !== undefined);
  const { families } = customScriptGrammar;
  const family = key && families.CompiledCard?.variants[""]?.keys[key]?.array?.items.family;
  return family ? families[family]?.variants[""]?.keys.cost?.number : undefined;
}

function findValidPrintedRule(params: Omit<ClauseParams, "rules">): ClauseScript | undefined {
  const printed = findPrintedRule(params);
  return printed && canCombine([printed.piece]) ? printed : undefined;
}

function findValidCombination(params: Omit<ClauseParams, "labels" | "rules">): ClauseScript | undefined {
  const combined = findCombinedScript(params);
  if (combined && canCombine([combined.piece])) {
    return combined;
  }
  const assembled = findAssembledScript(params);
  return assembled && canCombine([assembled.piece]) ? assembled : undefined;
}

function createUnreadClause({ section, text }: Pick<SuggestedClause, "section" | "text">): SuggestedClause {
  return { section, text, similar: [], match: CustomClauseMatch.NONE.value, effectCount: 0, cardIds: [] };
}

function withoutScript(clause: SuggestedClause): SuggestedClause {
  return { ...createUnreadClause(clause), similar: clause.similar };
}

function canCombine(pieces: readonly ScriptPiece[]): boolean {
  const script = combineScriptPieces(pieces);
  return (script.digiXrosRequirement?.length ?? 0) <= 1 && validateCustomScript(script).isValid;
}

function countPiecesThatFit(pieces: readonly ScriptPiece[]): number {
  let fitting = 0;
  let tooMany = pieces.length + 1;
  while (tooMany - fitting > 1) {
    const middle = tooMany === pieces.length + 1 ? pieces.length : Math.floor((fitting + tooMany) / 2);
    if (canCombine(pieces.slice(0, middle))) {
      fitting = middle;
    } else {
      tooMany = middle;
    }
  }
  return fitting;
}
