import { colorNames } from "#api/customCards/suggestion/colorNames";
import { getKeywordName } from "#api/customCards/suggestion/getKeywordName";
import { listScriptLeaves } from "#api/customCards/suggestion/listScriptLeaves";
import { normalizeClauseText } from "#api/customCards/suggestion/normalizeClauseText";
import { readClauseTemplate } from "#api/customCards/suggestion/readClauseTemplate";
import type { ScriptLeaf } from "#api/customCards/suggestion/ScriptLeaf";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";
import { scriptProseKeys } from "#api/customCards/suggestion/scriptProseKeys";
import { simplifyName } from "#api/customCards/suggestion/simplifyName";

type Params = { text: string; piece: ScriptPiece; reminders: ReadonlySet<string> };
type EvidenceGaps = { unread: string[]; unprinted: string[] };

const namePath = /\/(?:tokens|names|namesExact|texts|traits|traitSubstrings|excludeNames|excludeTraits)\//;
const ruleToken = /^[a-z]+[A-Z]/;
const scaledRequirementCost = /^\[digivolve\].*: ?cost \d+ for each\b/i;
const otherEffectReference = /(?<!n't )\bactivate\b[^.]*\[(?:main|security)\][^.]*\beffects?\b/i;
const tokenDescription = /\(digimon\/[^)]*\)?/gi;
const plainTokenDescription = /\([^()]*tokens are[^()]*\)?/gi;
const severalColors = /\b2 or more colors\b|\b2-color\b/gi;
const droppedToZero = /\b0 dp\b/gi;
const fusedPair = /\b2 of your digimon\b/gi;
const anyNumber = 99;
const unlimitedCount = 10000;
const keywordActionKinds: Readonly<Record<string, RegExp>> = {
  recovery: /"Recover|"addTop"|"placeFromDeck"/,
  save: /"PlaceUnder"/,
  usereq: /"WaiveColorRequirement"/,
};

export function findEvidenceGaps({ text, piece, reminders }: Params): EvidenceGaps {
  const clause = normalizeClauseText(text);
  if (scaledRequirementCost.test(clause) && !JSON.stringify(piece).includes('"scaling"')) {
    return { unread: ["scaled cost"], unprinted: [] };
  }
  const { values } = readClauseTemplate({ text, reminders });
  const requirements = piece.digivolutionRequirement ? [piece.digivolutionRequirement] : [];
  const gaps = [...piece.effects, ...requirements].flatMap((part) => {
    const leaves = listScriptLeaves({ value: part });
    const evidence = {
      clause,
      values,
      rules: leaves.filter(({ key }) => !scriptProseKeys.has(key)),
      keywordTexts: leaves.filter(({ key, path }) => key === "raw" && /\/keywords?\//.test(path)),
      json: JSON.stringify(part),
    };
    return [findNameGaps, findNumberGaps, findKeywordGaps, findWordingGaps].map((find) => find(evidence));
  });
  return {
    unread: gaps.flatMap(({ unread }) => unread),
    unprinted: gaps.flatMap(({ unprinted }) => unprinted),
  };
}

type Evidence = {
  clause: string;
  values: readonly (string | number)[];
  rules: readonly ScriptLeaf[];
  keywordTexts: readonly ScriptLeaf[];
  json: string;
};

function findNameGaps({ clause, values, rules, keywordTexts }: Evidence): EvidenceGaps {
  const strings = new Set(rules.map(({ value }) => simplifyName(String(value))));
  const keywordText = keywordTexts.map(({ value }) => normalizeClauseText(String(value)).toLowerCase()).join(" ");
  const clauseLetters = simplifyName(clause);
  return {
    unread: values.flatMap((value) =>
      typeof value === "number" || strings.has(simplifyName(value)) || keywordText.includes(`[${value.toLowerCase()}`)
        ? []
        : `name ${value}`,
    ),
    unprinted: rules.flatMap(({ path, value }) =>
      typeof value !== "string" ||
      !namePath.test(`${path}/`) ||
      ruleToken.test(value) ||
      clauseLetters.includes(simplifyName(value))
        ? []
        : `name ${value}`,
    ),
  };
}

function findNumberGaps({ clause, rules, keywordTexts, json }: Evidence): EvidenceGaps {
  const scriptNumbers = new Set(
    rules.flatMap(({ key, value }) =>
      typeof value === "number" && value !== anyNumber && (key !== "count" || value !== unlimitedCount)
        ? [Math.abs(value)]
        : [],
    ),
  );
  const scriptText = [...rules, ...keywordTexts].map(({ value }) => (typeof value === "string" ? value : "")).join(" ");
  const textNumbers = new Set((scriptText.match(/\d+/g) ?? []).map(Number));
  const withoutNames = clause.replace(/\[[^\]]*\]/g, "");
  const clauseNumbers = new Set((withoutNames.match(/\d+/g) ?? []).map(Number));
  const withoutImplied = [
    ...(/"multicolor":true/.test(json) ? [severalColors] : []),
    ...(/dpZero|dpReachedZero/i.test(json) ? [droppedToZero] : []),
    ...(/"DnaDigivolve"/.test(json) ? [fusedPair] : []),
  ].reduce((remaining, wording) => remaining.replace(wording, ""), removeParentheses(withoutNames));
  const requiredNumbers = (withoutImplied.match(/\d+/g) ?? []).map(Number);
  return {
    unread: requiredNumbers
      .filter((value) => value !== 1 && !scriptNumbers.has(value) && !textNumbers.has(value))
      .map((value) => `number ${value}`),
    unprinted: [...scriptNumbers]
      .filter((value) => value > 1 && !clauseNumbers.has(value))
      .map((value) => `number ${value}`),
  };
}

function removeParentheses(text: string): string {
  const shorter = text.replace(/\([^()]*\)/g, "");
  return shorter === text ? text : removeParentheses(shorter);
}

function findKeywordGaps({ clause, rules, json }: Evidence): EvidenceGaps {
  const letters = rules
    .map(({ key, value }) => `${key}${String(value)}`.toLowerCase().replace(/[^a-z]/g, ""))
    .join(" ");
  const clauseLetters = clause.toLowerCase().replace(/[^a-z]/g, "");
  const withoutReminders = clause.replace(/\([^()]*\)/g, "");
  return {
    unread: [...withoutReminders.matchAll(/<(?!\[)[^<>]*>?/g)].flatMap(([keyword]) => {
      const name = getKeywordName(keyword);
      return letters.includes(name) || keywordActionKinds[name]?.test(json) === true ? [] : `keyword ${name}`;
    }),
    unprinted: rules.flatMap(({ key, value }) =>
      key !== "keyword" || clauseLetters.includes(getKeywordName(String(value))) ? [] : `keyword ${String(value)}`,
    ),
  };
}

function findWordingGaps({ clause, rules, keywordTexts, json }: Evidence): EvidenceGaps {
  const words = clause.replace(/\[[^\]]*\]/g, "").toLowerCase();
  const withoutTokens = clause
    .replace(tokenDescription, "")
    .replace(plainTokenDescription, "")
    .replace(/\[[^\]]*\]/g, "")
    .toLowerCase();
  const keywordText = keywordTexts
    .map(({ value }) => String(value))
    .join(" ")
    .toLowerCase();
  const values = new Set(rules.map(({ value }) => String(value).toLowerCase()));
  const mentionsOpponent = /opponent|player|\btheir\b/.test(words) || /\[[^\]]*opponent[^\]]*turn\]/i.test(clause);
  const isOptional = rules.some(({ key, value }) => key === "optional" && value === true);
  const wordings = [
    ...colorNames.map((color) => ({
      name: color,
      printed: [words, withoutTokens].map((printed) => new RegExp(`\\b${color}\\b`).test(printed)),
      isInScript: values.has(color) || values.has(`otherthan${color}`) || keywordText.includes(color),
    })),
    {
      name: "once per turn",
      printed: [/\[once per turn\]/i.test(clause)],
      isInScript: /oncePerTurn/i.test(json),
    },
    {
      name: "twice per turn",
      printed: [/\[twice per turn\]/i.test(clause)],
      isInScript: /twicePerTurn/i.test(json),
    },
  ].filter(({ printed, isInScript }) => !printed.includes(isInScript));
  return {
    unread: [
      ...wordings.flatMap(({ name, isInScript }) => (isInScript ? [] : name)),
      ...(otherEffectReference.test(clause) && !/"(?:Rea|A)ctivate/.test(json) ? ["activated effect"] : []),
    ],
    unprinted: [
      ...wordings.flatMap(({ name, isInScript }) => (isInScript ? name : [])),
      ...(!mentionsOpponent && /pponent/.test(rules.map(({ value }) => String(value)).join(" ")) ? ["opponent"] : []),
      ...(isOptional && !/\bmay\b|\bby\b|\bup to\b|\bcan\b|<save>|<digi-burst |<decode|<overclock/.test(words)
        ? ["optional"]
        : []),
    ],
  };
}
