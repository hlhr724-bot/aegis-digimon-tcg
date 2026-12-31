import type { ClauseValue } from "#api/customCards/suggestion/ClauseTemplate";
import type { DerivedRules } from "#api/customCards/suggestion/DerivedRules";
import { findDerivedRule } from "#api/customCards/suggestion/findDerivedRule";
import { findEvidenceGaps } from "#api/customCards/suggestion/findEvidenceGaps";
import { getDerivedNumber } from "#api/customCards/suggestion/getDerivedNumber";
import { isPrintedLeaf } from "#api/customCards/suggestion/isPrintedLeaf";
import { listScriptLeaves } from "#api/customCards/suggestion/listScriptLeaves";
import type { ScriptLeaf } from "#api/customCards/suggestion/ScriptLeaf";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";
import { unifyScriptRules } from "#api/customCards/suggestion/unifyScriptRules";

type ScriptedText = { script: string; text: string; values: readonly ClauseValue[] };
type Params = {
  official: ScriptedText;
  varied: ScriptedText;
  reminders: ReadonlySet<string>;
  derived?: DerivedRules;
};
type Fields = Record<string, unknown>;

export function isFaithfulVariation(params: Params): boolean {
  return writesNewValues(params) && (followsOfficialScript(params) || readsWholeText(params));
}

function writesNewValues({ official, varied, derived }: Params): boolean {
  const written = new Set([...listLeaves(varied.script).values()].map(formatValue));
  const isComputed = (slot: number) =>
    derived?.unwritten?.includes(slot) === true ||
    derived?.rules.some((rule) => "slot" in rule && rule.slot === slot) === true;
  return varied.values.every(
    (value, slot) =>
      value === official.values[slot] ||
      isComputed(slot) ||
      written.has(formatValue(value)) ||
      varied.script.includes(`[${String(value)}]`),
  );
}

function followsOfficialScript({ official, varied, derived }: Params): boolean {
  const officialLeaves = listLeaves(official.script);
  const variedLeaves = listLeaves(varied.script);
  const isExplained = (path: string, leaf: ScriptLeaf["value"]) => {
    const before = officialLeaves.get(path);
    const rule = findDerivedRule({ derived, path, value: before });
    return rule === undefined
      ? before === leaf || isReplaced({ before, after: leaf, official, varied })
      : leaf === getDerivedNumber({ derived: rule, values: varied.values });
  };
  return (
    [...variedLeaves].every(([path, leaf]) => isExplained(path, leaf)) &&
    [...officialLeaves.keys()].every((path) => variedLeaves.has(path) || /\/kind\/\d+$/.test(path))
  );
}

type ReplacedParams = Pick<Params, "official" | "varied"> & {
  before: ScriptLeaf["value"] | undefined;
  after: ScriptLeaf["value"];
};

function isReplaced({ before, after, official, varied }: ReplacedParams): boolean {
  return official.values.some(
    (value, slot) =>
      isSameValue(before, value) && isSameValue(after, varied.values[slot]) && hasSameSign(before, after),
  );
}

function readsWholeText({ official, varied, reminders, derived }: Params): boolean {
  const known = new Set(listGaps({ ...official, reminders }));
  const computed = new Set(
    [
      ...(derived?.rules ?? []).map((rule) => getDerivedNumber({ derived: rule, values: varied.values })),
      ...(derived?.unwritten ?? []).map((slot) => varied.values[slot]),
    ].map((value) => `number ${value}`),
  );
  return listGaps({ ...varied, reminders }).every((gap) => known.has(gap) || computed.has(gap));
}

function listGaps({ script, text, reminders }: Omit<ScriptedText, "values"> & Pick<Params, "reminders">): string[] {
  const { unread, unprinted } = findEvidenceGaps({ text, piece: JSON.parse(script) as ScriptPiece, reminders });
  return [...unread, ...unprinted];
}

const stackZones: ReadonlySet<unknown> = new Set(["digivolutionCards", "linked"]);

function listLeaves(script: string): Map<string, ScriptLeaf["value"]> {
  const named = JSON.parse(script, (_, value: unknown) => (isFields(value) ? nameTokens(value) : value)) as unknown;
  const rules = JSON.parse(JSON.stringify(unifyScriptRules(named)), (key: string, value: unknown) =>
    key === "cards" && typeof value === "string"
      ? JSON.parse(value)
      : isFields(value) && isFields(value.filter) && stackZones.has(value.filter.zone)
        ? { ...value, isSelf: undefined }
        : value,
  ) as unknown;
  const leaves = listScriptLeaves({ value: rules }).filter(({ value }) => value !== undefined);
  return new Map(leaves.map(({ path, value }) => [path, value]));
}

function nameTokens({ customTokens, ...action }: Fields): Fields {
  const isPlayed = action.kind === "PlayToken" || action.kind === "PlayCustomToken";
  const tokens = customTokens ?? action.tokens;
  if (!isPlayed || !Array.isArray(tokens)) {
    return customTokens === undefined ? action : { ...action, customTokens };
  }
  const names = tokens.map((token: unknown) => (isFields(token) ? token.name : token));
  return { ...action, kind: "PlayToken", controller: undefined, tokens: names };
}

function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isSameValue(leaf: ScriptLeaf["value"] | undefined, value: ClauseValue | undefined): boolean {
  return (
    leaf !== undefined &&
    leaf !== null &&
    typeof leaf !== "boolean" &&
    value !== undefined &&
    isPrintedLeaf({ value: typeof leaf === "number" ? Math.abs(leaf) : leaf, printed: value })
  );
}

function hasSameSign(before: ScriptLeaf["value"] | undefined, after: ScriptLeaf["value"]): boolean {
  return typeof before !== "number" || Math.sign(before) === Math.sign(Number(after));
}

function formatValue(value: ScriptLeaf["value"]): string {
  return String(typeof value === "number" ? Math.abs(value) : value).toLowerCase();
}
