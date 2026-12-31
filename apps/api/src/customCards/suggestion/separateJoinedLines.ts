import { splitPrintedClauses } from "@aegis/shared/effects/printedClauses";

const joinedRule = /(?<=\S)[^\S\n]*(?=\(Rule\) |\*Also treat )/g;
const joinedRequirement =
  /^(Digivolve: \d+ from (?:Lv\.|(?!DigiXros)[^.(])*?)[^\S\n]*(?=When |This card\/Digimon |Treat this card|You may digivolve this card )/gm;
const joinedSentence = /(?<=[a-z]\.|\)\.?)(?=(?!Then|If|After|It|They|That)[A-Z][a-z]+ )/g;

export function separateJoinedLines(text: string): string {
  const separated = text.replace(joinedRule, "\n");
  const [first] = splitPrintedClauses(separated);
  const timedStart = first === undefined ? separated.length : separated.indexOf(first.text.split("\n", 1)[0] ?? "");
  const untimed = separated.slice(0, timedStart).replace(joinedRequirement, "$1\n").replace(joinedSentence, "\n");
  return untimed + separated.slice(timedStart);
}
