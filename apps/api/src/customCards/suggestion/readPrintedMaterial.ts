import { colorNames } from "#api/customCards/suggestion/colorNames";
import type { MaterialReference, PrintedMaterial } from "#api/customCards/suggestion/PrintedMaterial";

const separator = String.raw`(?:/|, or |, | or )`;
const color = `(?:${colorNames.join("|")})`;
const nameList = String.raw`\[[^\[\]]+\](?:${separator}\[[^\[\]]+\])*`;
const keywordList = `<[^<>]+>(?:${separator}<[^<>]+>)*`;
const place = String.raw`(?:in (?:(?:its )?(?:name|text)|any trait|any of its traits|one of its traits|(?:its )?traits)|traits?|text)`;
const reference = `(?:${nameList} ${place}|${keywordList}(?: (?:in (?:its )?)?text)?)`;
const material = new RegExp(
  [
    String.raw`^(?:(?<count>\d+|∞) )?(?<differentLevel>different-level )?(?:(?<not>non-)?(?<colors>${color}(?:${separator}${color})*) ?)?`,
    String.raw`(?:(?:lv\. ?|level )(?<level>\d+)(?: or (?<bound>lower|higher))? ?|(?<dpMax>\d+) dp or lower ?)?`,
    `(?:(?<names>${nameList})(?: (?<namesPlace>${place}))? ?)?(?:(?<kind>digimon|tamer)(?: cards?)? ?|cards? ?)?`,
    `(?:(?:w/|with )(?<references>${reference}(?: or w/${reference})*) ?)?(?:w/o (?<excluded>${nameList}) trait)?`,
    `(?:(?:w/|& )different (?<different>names|levels|colors|card numbers))?$`,
  ].join(""),
  "i",
);
const printedReference = new RegExp(`(${nameList}|${keywordList})(?: (${place}))?`, "gi");

export function readPrintedMaterial(text: string): PrintedMaterial | undefined {
  const groups = material.exec(text.trim())?.groups;
  if (groups === undefined || (groups.names !== undefined && groups.references !== undefined)) {
    return undefined;
  }
  const printedReferences = groups.references ?? [groups.names, groups.namesPlace].filter(Boolean).join(" ");
  const references = [...printedReferences.matchAll(printedReference)].map(readReference);
  const different = groups.differentLevel ? "levels" : groups.different?.toLowerCase();
  const levelOp = { lower: "lte", higher: "gte" }[groups.bound?.toLowerCase() ?? ""] ?? "eq";
  return {
    ...(groups.count && { count: groups.count === "∞" ? Infinity : Number(groups.count) }),
    ...(groups.kind && { kind: capitalize(groups.kind) }),
    ...(groups.colors && { colors: listColors({ printed: groups.colors, isExcluded: groups.not !== undefined }) }),
    ...(groups.level && { level: { op: levelOp, value: Number(groups.level) } }),
    ...(groups.dpMax && { dpMax: Number(groups.dpMax) }),
    ...(references.length > 0 && { references }),
    ...(groups.excluded && { excludedTraits: listTokens(groups.excluded) }),
    ...(different && { different }),
  } as PrintedMaterial;
}

function listColors({ printed, isExcluded }: { printed: string; isExcluded: boolean }): string[] {
  const colors: string[] = printed.toLowerCase().match(new RegExp(color, "g")) ?? [];
  return (isExcluded ? colorNames.filter((other) => !colors.includes(other)) : colors).map(capitalize);
}

function readReference([, names = "", printedPlace = ""]: RegExpExecArray): MaterialReference {
  return { match: getMatch({ names, place: printedPlace.toLowerCase() }), tokens: listTokens(names) };
}

function getMatch({ names, place: printedPlace }: { names: string; place: string }): MaterialReference["match"] {
  if (names.startsWith("<")) {
    return printedPlace === "" ? "keyword" : "keywordInText";
  }
  if (printedPlace === "") {
    return "nameExact";
  }
  if (/any|one of/.test(printedPlace)) {
    return "traitContains";
  }
  if (printedPlace.includes("name")) {
    return "name";
  }
  return printedPlace.includes("text") ? "text" : "trait";
}

function listTokens(names: string): string[] {
  return [...names.matchAll(/[[<]([^[\]<>]+)[\]>]/g)].map(([, token = ""]) => token.trim());
}

function capitalize(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}
