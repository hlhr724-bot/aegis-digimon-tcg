import { hasSameClauseValue } from "#api/customCards/suggestion/hasSameClauseValue";
import { listScriptLeaves } from "#api/customCards/suggestion/listScriptLeaves";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";

type Params = { piece: ScriptPiece; template: string; newNames: readonly string[] };

const impliedKinds: ReadonlySet<unknown> = new Set(["Digimon", "Tamer"]);

export function dropImpliedKinds({ piece, template, newNames }: Params): ScriptPiece {
  const isImplied = (kind: unknown) => impliedKinds.has(kind) && !template.includes(String(kind).toLowerCase());

  function drop(value: unknown, holder = ""): unknown {
    if (Array.isArray(value)) {
      return value.map((item) => drop(item));
    }
    if (typeof value !== "object" || value === null) {
      return value;
    }
    const { kind, ...others } = value as Record<string, unknown>;
    const entries = Object.entries(value).map(([key, child]) => [key, drop(child, key)] as const);
    const isNamed = listScriptLeaves({ value: { exact: others.namesExact, any: others.nameOrTrait } }).some(
      ({ value: name }) => newNames.some((newName) => typeof name === "string" && hasSameClauseValue(name, newName)),
    );
    const isRemoved = Array.isArray(kind) && isNamed && kind.every(isImplied);
    if (isRemoved && holder === "controllerControls") {
      return { ...Object.fromEntries(entries), kind: [...impliedKinds] };
    }
    return Object.fromEntries(isRemoved ? entries.filter(([key]) => key !== "kind") : entries);
  }

  return drop(piece) as ScriptPiece;
}
