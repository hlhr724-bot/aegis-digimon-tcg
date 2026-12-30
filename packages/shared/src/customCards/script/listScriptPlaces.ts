import { checkScriptGrammar, type ScriptNode } from "#shared/customCards/script/checkScriptGrammar";
import type { EditableScript } from "#shared/customCards/script/editCustomScript";
import { getAuthorScript } from "#shared/customCards/script/getAuthorScript";
import { ScriptPlaceKind } from "#shared/customCards/script/ScriptPlaceKind";
import type { ScriptValue } from "#shared/customCards/script/ScriptValue";

export interface ScriptPlace {
  kind: ScriptPlaceKind;
  node: ScriptNode;
  parent?: ScriptNode;
  owner?: ScriptNode;
}

type Params = { script: EditableScript; effectIndex: number };

const POINTER_KEYS = ["isSelf", "isSelfRef", "sameTarget", "sourceRef", "fromSelectionRef"] as const;

function isInside({ node, ancestor }: { node: ScriptNode; ancestor: ScriptNode }): boolean {
  return ancestor.path.length < node.path.length && ancestor.path.every((part, index) => part === node.path[index]);
}

function isPointer({ value }: ScriptNode): boolean {
  return POINTER_KEYS.some((key) => value[key] !== undefined && value[key] !== false);
}

export function listScriptPlaces({ script, effectIndex }: Params): ScriptPlace[] {
  const { nodes } = checkScriptGrammar({ script: getAuthorScript(script) as unknown as ScriptValue });
  const effectNodes = nodes.filter(({ path }) => path[0] === "effects" && path[1] === effectIndex);
  return effectNodes.flatMap((node): ScriptPlace[] => {
    if (node.familyName === "CardEffect") {
      return [{ kind: ScriptPlaceKind.EFFECT.value, node }];
    }
    const ancestors = effectNodes.filter((ancestor) => isInside({ node, ancestor }));
    const parent = ancestors.at(-1);
    const owner = ancestors.filter(({ value }) => typeof value.kind === "string").at(-1);
    if (node.familyName === "Action") {
      return [{ kind: ScriptPlaceKind.ACTION.value, node, parent, owner }];
    }
    const isCards =
      node.familyName === "Filter" &&
      !isPointer(node) &&
      parent !== undefined &&
      !isPointer(parent) &&
      ancestors.every(({ familyName }) => familyName !== "Filter");
    return isCards ? [{ kind: ScriptPlaceKind.CARDS.value, node, parent, owner }] : [];
  });
}
