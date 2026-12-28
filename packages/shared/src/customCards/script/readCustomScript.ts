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
  const { effects, printedOnly, ...cardFields } = getAuthorScript(script) as unknown as ScriptObject & {
    effects: ScriptObject[];
    printedOnly?: string[];
  };
  const { readRemaining } = createReadbackReader({ familyName: "CompiledCard", value: cardFields, path: [] });
  return {
    effects: effects.map((effect, index) => readEffect({ effect, index })),
    printedOnly: printedOnly ?? [],
    cardDetails: readRemaining(),
  };
}
