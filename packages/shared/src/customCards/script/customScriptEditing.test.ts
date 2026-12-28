import { describe, expect, it } from "vitest";
import { addCustomScriptAction } from "#shared/customCards/script/addCustomScriptAction";
import { addCustomScriptEffect } from "#shared/customCards/script/addCustomScriptEffect";
import type { CustomScriptValidation } from "#shared/customCards/script/CustomScriptValidation";
import { listCustomScriptActions } from "#shared/customCards/script/listCustomScriptActions";
import { listCustomScriptTriggers } from "#shared/customCards/script/listCustomScriptTriggers";
import { moveCustomScriptAction } from "#shared/customCards/script/moveCustomScriptAction";
import { officialScriptGrammar } from "#shared/customCards/script/officialScriptGrammar";
import { removeCustomScriptAction } from "#shared/customCards/script/removeCustomScriptAction";
import { removeCustomScriptEffect } from "#shared/customCards/script/removeCustomScriptEffect";
import { setCustomScriptValue } from "#shared/customCards/script/setCustomScriptValue";
import { validateCustomScript } from "#shared/customCards/script/validateCustomScript";
import type { CompiledCard } from "#shared/effects/ir/card";

const listPath = ["effects", 0, "actions"];

function getScript(result: CustomScriptValidation): CompiledCard {
  if (!result.isValid) {
    throw new Error(JSON.stringify(result.problems));
  }
  return result.script;
}

function getKinds(script: CompiledCard): string[] {
  return (script.effects[0]?.actions ?? []).map(({ kind }) => kind);
}

const empty: CompiledCard = { effects: [], coverage: "full", residual: [] };
const withEffect = getScript(addCustomScriptEffect({ script: empty, trigger: "OnPlay" }));
const twoActions = [
  { kind: "Draw", controller: "mine", amount: 1 } as const,
  { kind: "GainMemory", amount: 1 } as const,
].reduce((script, action) => getScript(addCustomScriptAction({ script, listPath, action })), withEffect);

describe("custom script editing", () => {
  it("adds every listed action, for every kind official cards use, to an empty effect", () => {
    const examples = listCustomScriptActions();
    const kinds = Object.keys(officialScriptGrammar.families.Action?.variants ?? {}).map((name) => name.split("/")[0]);
    expect(new Set(examples.map(({ kind }) => kind))).toEqual(new Set(kinds));
    const rejected = examples
      .map(({ kind, action }) => ({ kind, result: addCustomScriptAction({ script: withEffect, listPath, action }) }))
      .filter(({ result }) => !result.isValid);
    expect(rejected).toEqual([]);
  });

  it("adds an effect for every listed trigger", () => {
    const script = listCustomScriptTriggers()
      .slice(0, 9)
      .reduce((current, trigger) => getScript(addCustomScriptEffect({ script: current, trigger })), empty);
    expect(script.effects).toHaveLength(9);
    expect(listCustomScriptTriggers()).toContain("WhenDigivolving");
  });

  it("inserts, moves and removes actions", () => {
    const suspend = { kind: "Hatch" } as const;
    expect(
      getKinds(getScript(addCustomScriptAction({ script: twoActions, listPath, action: suspend, index: 0 }))),
    ).toEqual(["Hatch", "Draw", "GainMemory"]);
    const moved = getScript(moveCustomScriptAction({ script: twoActions, listPath, fromIndex: 0, toIndex: 1 }));
    expect(getKinds(moved)).toEqual(["GainMemory", "Draw"]);
    expect(getKinds(getScript(removeCustomScriptAction({ script: moved, listPath, index: 0 })))).toEqual(["Draw"]);
    expect(getScript(removeCustomScriptEffect({ script: moved, index: 0 })).effects).toEqual([]);
  });

  it("sets and clears a value without changing the original script", () => {
    const path = [...listPath, 0, "amount"];
    const edited = getScript(setCustomScriptValue({ script: twoActions, path, value: 3 }));
    expect(edited.effects[0]?.actions[0]).toMatchObject({ amount: 3 });
    expect(twoActions.effects[0]?.actions[0]).toMatchObject({ amount: 1 });
    const optional = getScript(
      setCustomScriptValue({ script: twoActions, path: [...listPath, 0, "optional"], value: true }),
    );
    expect(optional.effects[0]?.actions[0]).toHaveProperty("optional", true);
    const cleared = getScript(
      setCustomScriptValue({ script: optional, path: [...listPath, 0, "optional"], value: undefined }),
    );
    expect(cleared).toEqual(twoActions);
  });

  it("refuses values and paths that would break the script", () => {
    const setAmount = setCustomScriptValue({ script: twoActions, path: [...listPath, 0, "amount"], value: 1000 });
    expect(setAmount).toMatchObject({ isValid: false, problems: [{ code: "out_of_range" }] });
    for (const path of [
      [...listPath, 9, "amount"],
      ["missing", "key"],
      [...listPath, "0"],
    ]) {
      expect(setCustomScriptValue({ script: twoActions, path, value: 1 })).toMatchObject({
        isValid: false,
        problems: [{ code: "path_not_found" }],
      });
    }
    expect(setCustomScriptValue({ script: twoActions, path: ["__proto__"], value: {} })).toMatchObject({
      isValid: false,
      problems: [{ code: "forbidden_key" }],
    });
    expect(removeCustomScriptAction({ script: twoActions, listPath, index: 5 }).isValid).toBe(false);
    expect(validateCustomScript(twoActions).isValid).toBe(true);
  });
});
