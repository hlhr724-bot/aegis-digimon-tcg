import { hasPrintedCopyLimit } from "@aegis/shared/customCards/hasPrintedCopyLimit";
import type { CardEffect } from "@aegis/shared/effects/ir/card";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";

type RuleGrant = Pick<
  Extract<CardEffect["actions"][number], { kind: "GrantStatic" }>,
  "grant" | "tokens" | "nameContainsOnly"
>;
type RuleReader = { line: RegExp; read: (matches: string[]) => RuleGrant[] };

const nameList = String.raw`\[[^[\].]+\](?:(?:/|, and |, | and )\[[^[\].]+\])*`;
const traitList = String.raw`\[[^[\].]+\](?: (?:type|form|attribute|trait))?(?:(?:/|, and |, | and )\[[^[\].]+\](?: (?:type|form|attribute|trait))?)*`;
const start = String.raw`^\s*[[(]Rule[\])]\s*`;
const oldNameLine = String.raw`^\s*(?:This card/Digimon is also treated as if its name is|The name of this card/Digimon is also treated as) `;

const printedTextRules = [
  new RegExp(`${start}Name: Not treated as including ${nameList}\\.*\\s*$`, "i"),
  new RegExp(
    `${start}Card Number: Also treated as (\\[[A-Z0-9]+-\\d+\\])\\. A deck may not have more than 4 total copies of this and \\1\\.*\\s*$`,
    "i",
  ),
  /^\s*This card is also treated as level \d+ for \[[^[\]]+\]['’]s assembly\.*\s*$/i,
];

const readers: readonly RuleReader[] = [
  {
    line: new RegExp(`${start}Trait: Has (?:the )?(${traitList})\\.*\\s*$`, "i"),
    read: ([traits = ""]) => [{ grant: "trait", tokens: listNames(traits) }],
  },
  {
    line: new RegExp(`${start}Name: (?:Also treated|Treated) as (having |including )?(${nameList})\\.*\\s*$`, "i"),
    read: ([inclusion, names = ""]) => [
      { grant: "name", tokens: listNames(names), ...(inclusion && { nameContainsOnly: true }) },
    ],
  },
  {
    line: new RegExp(`${oldNameLine}(${nameList})\\.*\\s*$`, "i"),
    read: ([names = ""]) => [{ grant: "name", tokens: listNames(names) }],
  },
  {
    line: new RegExp(
      `${start}Also (?:has|treated as) Name: (${nameList}) and (?:has )?Trait: (${traitList})\\.*\\s*$`,
      "i",
    ),
    read: ([names = "", traits = ""]) => [
      { grant: "name", tokens: listNames(names) },
      { grant: "trait", tokens: listNames(traits) },
    ],
  },
];

export function readRuleLine(text: string): ScriptPiece | undefined {
  if (!text.trim().includes("\n") && (hasPrintedCopyLimit(text) || printedTextRules.some((rule) => rule.test(text)))) {
    return { effects: [] };
  }
  for (const { line, read } of readers) {
    const [, ...matches] = line.exec(text) ?? [];
    if (matches.length > 0) {
      return { effects: [createRuleEffect(read(matches))] };
    }
  }
  return undefined;
}

function createRuleEffect(grants: readonly RuleGrant[]): CardEffect {
  return {
    trigger: "Rule",
    actions: grants.map((grant) => ({
      kind: "GrantStatic",
      target: { filter: { isSelfRef: true }, count: 1, isSelf: true },
      ...grant,
    })),
  };
}

function listNames(names: string): string[] {
  return [...names.matchAll(/\[([^\]]+)\]/g)].map(([, name = ""]) => name.trim());
}
