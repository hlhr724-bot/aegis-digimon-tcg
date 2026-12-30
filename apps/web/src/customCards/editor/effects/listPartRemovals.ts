import { changeCustomScriptPart } from "@aegis/shared/customCards/script/changeCustomScriptPart";
import type { ScriptPlace } from "@aegis/shared/customCards/script/listScriptPlaces";
import { ScriptPlaceKind } from "@aegis/shared/customCards/script/ScriptPlaceKind";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { getPartText } from "@/customCards/editor/effects/getPartText";
import type { ReadbackMessages } from "@/customCards/editor/effects/ReadbackMessages";
import type { Translate } from "@/i18n/translationTypes";

type Params = { script: CompiledCard; place: ScriptPlace; messages: ReadbackMessages; t: Translate };
type PartRemoval = { value: string; label: string; script: CompiledCard };
type Removal = Pick<PartRemoval, "value" | "label"> & {
  path: ScriptPlace["node"]["path"];
  changes: Record<string, unknown>;
};

const EFFECT_KEYS = ["frequency", "optional", "condition", "cost"];
const ACTION_KEYS = ["optional", "condition", "cost", "scaling"];
const LISTED_KEYS: ReadonlySet<string> = new Set(["kind", "colors", "nameOrTrait"]);

function listHeadlineRemovals({ place: { kind, node }, messages }: Params): Removal[] {
  const isEffect = kind === ScriptPlaceKind.EFFECT.value;
  return (isEffect ? EFFECT_KEYS : ACTION_KEYS)
    .filter((key) => node.value[key] !== undefined)
    .map((key) => ({
      value: key,
      label: getPartText({ node, key, messages }),
      path: node.path,
      changes: {
        [key]: undefined,
        ...(key === "cost" && !isEffect && { optional: undefined, abortOnDecline: undefined }),
      },
    }));
}

function listFilterRemovals({ place: { node }, messages }: Params): Removal[] {
  return Object.entries(node.value).flatMap(([key, value]) => {
    const entries = LISTED_KEYS.has(key) && Array.isArray(value) ? value : undefined;
    return (entries ?? [value]).map((entry, index) => {
      const others = entries?.filter((_, position) => position !== index) ?? [];
      return {
        value: `${key}.${index}`,
        label: getPartText({ node: { ...node, value: { [key]: entries ? [entry] : value } }, messages }),
        path: node.path,
        changes: { [key]: others.length > 0 ? others : undefined },
      };
    });
  });
}

function listCountRemovals({ place: { parent }, t }: Params): Removal[] {
  if (parent === undefined) {
    return [];
  }
  const { path, value } = parent;
  return [
    ...(value.upTo === true
      ? [{ value: "upTo", label: t("customCards.editor.part.upTo"), path, changes: { upTo: undefined } }]
      : []),
    ...(parent.familyName === "Condition" && value.count !== undefined
      ? [{ value: "count", label: t("customCards.editor.part.countAtLeast"), path, changes: { count: undefined } }]
      : []),
  ];
}

export function listPartRemovals(params: Params): PartRemoval[] {
  const removals =
    params.place.kind === ScriptPlaceKind.CARDS.value
      ? [...listCountRemovals(params), ...listFilterRemovals(params)]
      : listHeadlineRemovals(params);
  return removals.flatMap(({ value, label, path, changes }) => {
    const validation = changeCustomScriptPart({ script: params.script, path, changes });
    return validation.isValid ? [{ value, label, script: validation.script }] : [];
  });
}
