import { createReadbackReader } from "#shared/customCards/script/createReadbackReader";
import type { CustomScriptEffectReadback, CustomScriptReadback } from "#shared/customCards/script/CustomScriptReadback";
import { getAuthorScript, type AuthorScript } from "#shared/customCards/script/getAuthorScript";
import type { ScriptObject } from "#shared/customCards/script/ScriptValue";
import type { CompiledCard } from "#shared/effects/ir/card";

const HEADLINE_KEYS = ["frequency", "optional", "condition", "cost"] as const;

type EffectParams = { effect: ScriptObject; index: number };

function readEffect({ effect, index }: EffectParams): CustomScriptEffectReadback {
  const path = ["effects", index];
  const { readKey, readRemaining } = createReadbackReader({ familyName: "CardEffect", value: effect, path });
  const actions = effect.actions as unknown as ScriptObject[];
  const trigger = readKey("trigger");
  const headline = Object.fromEntries(
    HEADLINE_KEYS.filter((key) => effect[key] !== undefined).map((key) => [key, readKey(key)]),
  );
  return {
    path,
    trigger,
    ...headline,
    details: readRemaining()
      .filter((detail) => detail.path.at(-1) !== "actions")
      .map(({ segments }) => segments),
    actions: actions.map((action, actionIndex) => {
      const actionPath = [...path, "actions", actionIndex];
      const { readNode } = createReadbackReader({ familyName: "Action", value: action, path: actionPath });
      return { path: actionPath, kind: String(action.kind), segments: readNode() };
    }),
  };
}

export function readCustomScript(script: CompiledCard | AuthorScript): CustomScriptReadback {
  const { effects, printedOnly, printedOnlyClauses, ...cardFields } = getAuthorScript(script);
  const { readRemaining } = createReadbackReader({
    familyName: "CompiledCard",
    value: cardFields as unknown as ScriptObject,
    path: [],
  });
  return {
    effects: effects.map((effect, index) => readEffect({ effect: effect as unknown as ScriptObject, index })),
    printedOnly: [...(printedOnly ?? []), ...(printedOnlyClauses ?? []).map(({ text }) => text)],
    cardDetails: readRemaining(),
  };
}
