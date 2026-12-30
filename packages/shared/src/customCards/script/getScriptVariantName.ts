import { getOwnEntry } from "#shared/customCards/script/getOwnEntry";
import type { ScriptFamily } from "#shared/customCards/script/ScriptGrammar";
import type { ScriptObject } from "#shared/customCards/script/ScriptValue";

type Params = { family: ScriptFamily; value: ScriptObject };

export function getScriptVariantName({ family, value }: Params): string {
  if (family.discriminator === undefined) {
    return "";
  }
  const kind = String(getOwnEntry(value, family.discriminator));
  const refinement = family.refinements === undefined ? undefined : getOwnEntry(family.refinements, kind);
  if (refinement === undefined) {
    return kind;
  }
  const refined = getOwnEntry(value, refinement);
  return `${kind}/${typeof refined === "string" ? refined : typeof refined}`;
}
