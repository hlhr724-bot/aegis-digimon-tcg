import { canonicalizeScript } from "#api/customCards/suggestion/canonicalizeScript";
import { getLeafRole } from "#api/customCards/suggestion/getLeafRole";
import { getPrintedPosition } from "#api/customCards/suggestion/getPrintedPosition";
import { listRepeatedParts } from "#api/customCards/suggestion/listRepeatedParts";
import { listScriptRules } from "#api/customCards/suggestion/listScriptRules";
import type { ScriptLeaf } from "#api/customCards/suggestion/ScriptLeaf";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";
import type { MeaningfulLeaf } from "#api/customCards/suggestion/SlotMeaning";

type ValueByPath = ReadonlyMap<string, ScriptLeaf["value"]>;
type TargetParams = { path: string; valueByPath: ValueByPath };

const stackZones: ReadonlySet<unknown> = new Set(["digivolutionCards", "linked"]);
const nameInFilter =
  /\/(sourceFilter|digivolveIntoFilter|underFilter|target\/filter)\/((?:nameOrTrait|namesExact)\/.+)$/;

export function listMeaningfulLeaves(piece: ScriptPiece): MeaningfulLeaf[] {
  const valueByPath: ValueByPath = new Map(listScriptRules(piece).map(({ path, value }) => [path, value]));
  const repeatedParts = [...listRepeatedParts({ value: canonicalizeScript(piece) })];
  const getKind = (path: string) => valueByPath.get(`${path}/kind`);
  return [...valueByPath].flatMap(([path, value]) => {
    if ((typeof value !== "string" && typeof value !== "number") || isImpliedNumber({ path, valueByPath })) {
      return [];
    }
    const follows = getFollowedCount({ path, valueByPath });
    const repeats = getRepeatedPath({ path, repeatedParts });
    const carries = getCarriedPath({ path, valueByPath });
    const meaning = getMeaning({ path, valueByPath });
    const action = /^.*\/actions\/\d+/.exec(path)?.[0] ?? "";
    const parent = path.slice(0, path.lastIndexOf("/"));
    return [
      {
        path,
        value: typeof value === "number" ? Math.abs(value) : value,
        sign: typeof value === "number" && value < 0 ? -1 : 1,
        effect: path.split("/").slice(0, 3).join("/"),
        meaning,
        actionMeaning: `${String(valueByPath.get(`${action}/kind`))}>${meaning}`,
        role: getLeafRole({
          path,
          value,
          kind: getKind(parent),
          operation: valueByPath.get(`${parent}/op`),
          source: valueByPath.get(`${parent}/source`),
          mode: valueByPath.get(`${action}/mode`),
          isTrashedFromStack:
            valueByPath.get(`${action}/kind`) === "Trash" &&
            valueByPath.get(`${parent}/filter/zone`) === "digivolutionCards",
        }),
        position: getPrintedPosition({ path, getKind }),
        alternative: path.replace(/\/options\/\d+/g, "/options").replace(/additional\w+\/\d+/, "source"),
        ...(follows !== undefined && { follows }),
        ...(repeats !== undefined && { repeats }),
        ...(carries !== undefined && { carries }),
      },
    ];
  });
}

type RepeatedPathParams = { path: string; repeatedParts: readonly (readonly [string, string])[] };

function getRepeatedPath({ path, repeatedParts }: RepeatedPathParams): string | undefined {
  const [repeated, first] = repeatedParts.find(([part]) => path.startsWith(`${part}/`)) ?? [];
  return repeated === undefined || first === undefined ? undefined : first + path.slice(repeated.length);
}

function getCarriedPath({ path, valueByPath }: TargetParams): string | undefined {
  const [, holder, name] = nameInFilter.exec(path) ?? [];
  if (holder !== "target/filter") {
    return undefined;
  }
  const effect = path.split("/").slice(0, 3).join("/");
  return [...valueByPath.keys()].find((other) => {
    const [, otherHolder, otherName] = nameInFilter.exec(other) ?? [];
    return (
      other.startsWith(`${effect}/`) &&
      otherHolder !== undefined &&
      otherHolder !== holder &&
      otherName === name &&
      valueByPath.get(other) === valueByPath.get(path)
    );
  });
}

function isImpliedNumber({ path, valueByPath }: TargetParams): boolean {
  if (path.endsWith("/choose")) {
    const options = `${path.replace(/choose$/, "options")}/`;
    const listed = [...valueByPath.keys()].filter((other) => other.startsWith(options));
    return valueByPath.get(path) === new Set(listed.map((other) => other.slice(options.length).split("/")[0])).size;
  }
  const target = path.replace(/\/count$/, "");
  const isSelf = valueByPath.get(`${target}/isSelf`) === true || valueByPath.get(`${target}/filter/isSelfRef`) === true;
  const isTopCard = valueByPath.get(path) === 1 && valueByPath.get(`${target}/filter/position`) === "top";
  const isTriggerSubject = valueByPath.get(`${target}/sourceRef`) === "triggerSubject";
  return (
    target !== path &&
    (isTopCard || isTriggerSubject || (isSelf && !stackZones.has(valueByPath.get(`${target}/filter/zone`))))
  );
}

function getFollowedCount({ path, valueByPath }: TargetParams): string | undefined {
  const [, keyword] = /^(.*\/keywords\/\d+)\/amount$/.exec(path) ?? [];
  if (keyword !== undefined) {
    const effect = keyword.replace(/\/keywords\/\d+$/, "");
    const gained = [...valueByPath.keys()].find(
      (other) => other.startsWith(`${effect}/actions/`) && other.endsWith("/keyword/amount"),
    );
    if (gained !== undefined) {
      return gained;
    }
  }
  const effect = path.split("/").slice(0, 3).join("/");
  if (path.endsWith("/cost/target/count") && valueByPath.get(`${effect}/keywords/0/keyword`) === "DigiBurst") {
    return `${effect}/keywords/0/amount`;
  }
  const target = path.replace(/\/count$/, "");
  const selection = valueByPath.get(`${target}/fromSelectionRef`);
  if (target === path || (selection === undefined && valueByPath.get(`${target}/sameTarget`) !== true)) {
    return undefined;
  }
  const earlier = [...valueByPath.keys()].slice(0, [...valueByPath.keys()].indexOf(path)).reverse();
  const followed = earlier.find((other) =>
    selection === undefined
      ? /\/target\/count$/.test(other)
      : /\/bindAs$/.test(other) && valueByPath.get(other) === selection,
  );
  return followed?.replace(/\/bindAs$/, "/count") ?? "";
}

function getMeaning({ path, valueByPath }: TargetParams): string {
  const match = path.includes("/tokens/") ? valueByPath.get(path.replace(/\/tokens\/\d+$/, "/match")) : undefined;
  const words = path.split("/").filter((word) => word !== "" && !/^\d+$/.test(word));
  const field = words.slice(words.lastIndexOf("actions") + 1).join("/");
  return match === undefined ? field : `${field}:${String(match)}`;
}
