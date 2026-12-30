import { getKeywordName } from "#api/customCards/suggestion/getKeywordName";
import { listScriptLeaves } from "#api/customCards/suggestion/listScriptLeaves";
import { normalizeClauseText } from "#api/customCards/suggestion/normalizeClauseText";
import { readClauseTemplate } from "#api/customCards/suggestion/readClauseTemplate";
import type { ScriptLeaf } from "#api/customCards/suggestion/ScriptLeaf";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";
import { scriptProseKeys } from "#api/customCards/suggestion/scriptProseKeys";

type Params = { text: string; piece: ScriptPiece; reminders: ReadonlySet<string> };

const colors = ["red", "blue", "yellow", "green", "black", "purple", "white"];
const namePath = /\/(?:tokens|names|namesExact|texts|traits|traitSubstrings|excludeNames|excludeTraits)\//;
const ruleToken = /^[a-z]+[A-Z]/;
const otherEffectReference = /\bactivate\b[^.]*\[(?:main|security)\][^.]*\beffects?\b/i;
const keywordActionKinds: Readonly<Record<string, RegExp>> = {
  recovery: /"Recover"|"addTop"/,
  save: /"PlaceUnder"/,
  usereq: /"WaiveColorRequirement"/,
};

export function hasPieceEvidence({ text, piece, reminders }: Params): boolean {
  const clause = normalizeClauseText(text);
  const { values } = readClauseTemplate({ text, reminders });
  return [...piece.effects, ...(piece.digivolutionRequirement ?? [])].every((part) => {
    const leaves = listScriptLeaves({ value: part });
    const rules = leaves.filter(({ key }) => !scriptProseKeys.has(key));
    const keywordTexts = leaves.filter(({ key, path }) => key === "raw" && /\/keywords?\//.test(path));
    const evidence = { clause, values, rules, keywordTexts, json: JSON.stringify(part) };
    return hasSameNames(evidence) && hasSameNumbers(evidence) && hasSameKeywords(evidence) && hasSameWording(evidence);
  });
}

type Evidence = {
  clause: string;
  values: readonly (string | number)[];
  rules: readonly ScriptLeaf[];
  keywordTexts: readonly ScriptLeaf[];
  json: string;
};

function hasSameNames({ clause, values, rules, keywordTexts }: Evidence): boolean {
  const strings = new Set(rules.map(({ value }) => String(value).toLowerCase()));
  const keywordText = keywordTexts.map(({ value }) => normalizeClauseText(String(value)).toLowerCase()).join(" ");
  const lowerClause = clause.toLowerCase();
  return (
    values.every(
      (value) =>
        typeof value === "number" ||
        strings.has(value.toLowerCase()) ||
        keywordText.includes(`[${value.toLowerCase()}`),
    ) &&
    rules.every(
      ({ path, value }) =>
        typeof value !== "string" ||
        !namePath.test(`${path}/`) ||
        ruleToken.test(value) ||
        lowerClause.includes(normalizeClauseText(value).toLowerCase()),
    )
  );
}

function hasSameNumbers({ clause, rules, keywordTexts }: Evidence): boolean {
  const scriptNumbers = new Set(rules.flatMap(({ value }) => (typeof value === "number" ? [Math.abs(value)] : [])));
  const scriptText = [...rules, ...keywordTexts].map(({ value }) => (typeof value === "string" ? value : "")).join(" ");
  const textNumbers = new Set((scriptText.match(/\d+/g) ?? []).map(Number));
  const withoutNames = clause.replace(/\[[^\]]*\]/g, "");
  const clauseNumbers = new Set((withoutNames.match(/\d+/g) ?? []).map(Number));
  const requiredNumbers = (withoutNames.replace(/\([^()]*\)/g, "").match(/\d+/g) ?? []).map(Number);
  return (
    requiredNumbers.every((value) => value === 1 || scriptNumbers.has(value) || textNumbers.has(value)) &&
    [...scriptNumbers].every((value) => value <= 1 || clauseNumbers.has(value))
  );
}

function hasSameKeywords({ clause, rules, json }: Evidence): boolean {
  const letters = rules
    .map(({ key, value }) => `${key}${String(value)}`.toLowerCase().replace(/[^a-z]/g, ""))
    .join(" ");
  const clauseLetters = clause.toLowerCase().replace(/[^a-z]/g, "");
  const withoutReminders = clause.replace(/\([^()]*\)/g, "");
  return (
    [...withoutReminders.matchAll(/<(?!\[)[^<>]*>?/g)].every(([keyword]) => {
      const name = getKeywordName(keyword);
      return letters.includes(name) || keywordActionKinds[name]?.test(json) === true;
    }) && rules.every(({ key, value }) => key !== "keyword" || clauseLetters.includes(getKeywordName(String(value))))
  );
}

function hasSameWording({ clause, rules, json }: Evidence): boolean {
  const words = clause.replace(/\[[^\]]*\]/g, "").toLowerCase();
  const values = new Set(rules.map(({ value }) => String(value).toLowerCase()));
  const isLimited = /\[once per turn\]/i.test(clause);
  const mentionsOpponent = /opponent|player|\btheir\b/.test(words);
  const isOptional = rules.some(({ key, value }) => key === "optional" && value === true);
  return (
    colors.every((color) => new RegExp(`\\b${color}\\b`).test(words) === values.has(color)) &&
    isLimited === /oncePerTurn/i.test(json) &&
    /\[twice per turn\]/i.test(clause) === /twicePerTurn/i.test(json) &&
    (mentionsOpponent || !/pponent/.test(rules.map(({ value }) => String(value)).join(" "))) &&
    (!isOptional || /\bmay\b|\bby\b|\bup to\b|\bcan\b|<save>|<digi-burst /.test(words)) &&
    (!otherEffectReference.test(clause) || /"Activate/.test(json))
  );
}
