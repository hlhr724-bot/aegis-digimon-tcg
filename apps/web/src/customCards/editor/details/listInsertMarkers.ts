import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { customScriptReadbackMessages } from "@aegis/shared/customCards/script/customScriptReadbackMessages";
import { KEYWORDS, type Keyword } from "@aegis/shared/effects/ir/keywords";
import { PRINTED_TIMING_LABELS } from "@aegis/shared/effects/printedClauses";

type InsertMarkers = { common: readonly string[]; more: readonly string[] };

const LIMITS = ["[Once Per Turn]", "[Twice Per Turn]"];
const KEYWORD_NUMBERS: Partial<Record<Keyword, string>> = {
  Draw: "1",
  SecurityAttack: "+1",
  DeDigivolve: "1",
  Recovery: "+1 (Deck)",
  DigiBurst: "2",
  Digisorption: "-2",
  MaterialSave: "2",
  Decoy: "(Black)",
};
const PRINTED_KEYWORDS: Partial<Record<Keyword, string>> = {
  DeDigivolve: "De-Digivolve",
};
const EXCLUDED_KEYWORDS: ReadonlySet<Keyword> = new Set([
  "DigiXrosSubstitute",
  "UseReq",
  "LinkMax",
  "Link",
  "Partition",
  "Decode",
  "Overclock",
  "Detach",
  "Fragment",
]);
const COMMON: Record<CustomTextSection, readonly string[]> = {
  effect: [
    "[On Play]",
    "[When Digivolving]",
    "[When Attacking]",
    "[Your Turn]",
    "[Main]",
    "[Once Per Turn]",
    "＜Blocker＞",
    "＜Draw 1＞",
  ],
  inherited: ["[When Attacking]", "[Your Turn]", "[All Turns]", "[Once Per Turn]", "＜Jamming＞", "＜Draw 1＞"],
  security: ["[Security]", "＜Draw 1＞"],
  option: ["[Main]", "＜Draw 1＞", "＜Recovery +1 (Deck)＞", "＜De-Digivolve 1＞"],
  link: ["[When Linking]", "[When Attacking]", "[Your Turn]", "[All Turns]", "[Once Per Turn]", "＜Draw 1＞"],
};

function formatKeyword(keyword: Keyword): string {
  const name =
    PRINTED_KEYWORDS[keyword] ??
    customScriptReadbackMessages[`customCards.readback.value.keyword.${keyword}`] ??
    keyword;
  return `＜${[name, KEYWORD_NUMBERS[keyword]].filter(Boolean).join(" ")}＞`;
}

export function listInsertMarkers(section: CustomTextSection): InsertMarkers {
  const common = COMMON[section];
  const timings = Object.values(PRINTED_TIMING_LABELS).map((label) => `[${label}]`);
  const keywords = KEYWORDS.filter((keyword) => !EXCLUDED_KEYWORDS.has(keyword)).map(formatKeyword);
  const hasOneTiming = section === CustomTextSection.SECURITY.value || section === CustomTextSection.OPTION.value;
  const all = [...(hasOneTiming ? [] : [...timings, ...LIMITS]), ...keywords];
  return { common, more: all.filter((marker) => !common.includes(marker)) };
}
