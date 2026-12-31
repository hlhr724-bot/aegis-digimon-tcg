import { CustomClauseMatch } from "@aegis/shared/customCards/CustomClauseMatch";
import type { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { normalizeCustomKeywordName } from "@aegis/shared/customCards/normalizeCustomKeywordName";
import type { CustomScriptRules } from "@aegis/shared/customCards/script/CustomScriptRules";
import type { Action } from "@aegis/shared/effects/ir/actions/action";
import type { CardEffect } from "@aegis/shared/effects/ir/card";
import type { ClauseScript } from "#api/customCards/suggestion/ClauseScript";
import { placeInSection } from "#api/customCards/suggestion/placeInSection";

type FindClause = (text: string) => ClauseScript | undefined;
type Params = { text: string; section: CustomTextSection; rules: CustomScriptRules; findClause: FindClause };

const printedKeyword = /^[＜<]([^＜＞<>]+)[＞>]\.?\s*(?:\((?:[^()]|\([^()]*\))*\))?\.?$/;
const playedToken =
  /^((?:\[[^\]]+\]\s*)+)(you may )?play (\d+|an?) \[([^\]]+)\] tokens?(?: without paying (?:the|its|their) (?:memory )?costs?)?\.?\s*(?:\((?:[^()]|\([^()]*\))*\))?\.?$/i;

export function findSetReference({ text, section, rules, findClause }: Params): ClauseScript | undefined {
  const effects =
    readPrintedKeyword({ text, rules, section }) ?? readPlayedToken({ text: text.trim(), rules, findClause });
  return effects && { match: CustomClauseMatch.COMBINED.value, piece: { effects }, cardIds: [] };
}

function readPrintedKeyword({
  text,
  section,
  rules: { keywordNames = [] },
}: Omit<Params, "findClause">): CardEffect[] | undefined {
  const printedName = printedKeyword.exec(text.trim())?.[1];
  const name =
    printedName &&
    keywordNames.find((candidate) => normalizeCustomKeywordName(candidate) === normalizeCustomKeywordName(printedName));
  if (!name) {
    return undefined;
  }
  const effect = { trigger: "Static", actions: [], customKeywords: [name] } as CardEffect;
  return placeInSection({ piece: { effects: [effect] }, section }).effects;
}

function readPlayedToken({
  text,
  rules: { tokenNames = [] },
  findClause,
}: Omit<Params, "section">): CardEffect[] | undefined {
  const [, timing = "", choice, printedCount = "", printedName = ""] = playedToken.exec(text) ?? [];
  const name = tokenNames.find((candidate) => candidate.toLowerCase() === printedName.trim().toLowerCase());
  if (!name) {
    return undefined;
  }
  const timed = findClause(`${timing.trim()} ＜Draw 1＞`)?.piece.effects ?? [];
  if (timed.length === 0 || timed.some(({ actions }) => actions.length !== 1 || actions[0]?.kind !== "Draw")) {
    return undefined;
  }
  const action = {
    kind: "PlayCustomToken",
    customTokens: [name],
    count: Number(printedCount) || 1,
    payCost: false,
    ...(choice && { optional: true }),
  } as unknown as Action;
  return timed.map(({ description: _drawText, ...effect }) => ({ ...effect, actions: [action] }));
}
