import { expect, it } from "vitest";
import { changeCustomScriptPart } from "#shared/customCards/script/changeCustomScriptPart";
import { listScriptPlaces } from "#shared/customCards/script/listScriptPlaces";
import type { CompiledCard } from "#shared/effects/ir/card";

const script: CompiledCard = {
  coverage: "full",
  residual: [],
  effects: [
    { trigger: "OnPlay", actions: [{ kind: "Draw", controller: "mine", amount: 1 }] },
    {
      trigger: "YourTurn",
      actions: [
        {
          kind: "SubTrigger",
          event: "whenAnyDigivolves",
          sourceFilter: { controller: "mine" },
          actions: [
            { kind: "Delete", target: { filter: { controller: "opponent", kind: ["Digimon"] }, count: 1 } },
            { kind: "Unsuspend", target: { filter: { isSelfRef: true }, count: 1, isSelf: true } },
          ],
        },
      ],
    },
  ],
} as CompiledCard;

it("lists the effect, its nested actions and the cards they choose, but not cards that are already fixed", () => {
  const places = listScriptPlaces({ script, effectIndex: 1 });
  expect(places.map(({ kind, node, owner }) => [kind, node.path.slice(2).join("."), owner?.value.kind])).toEqual([
    ["effect", "", undefined],
    ["action", "actions.0", undefined],
    ["cards", "actions.0.sourceFilter", "SubTrigger"],
    ["action", "actions.0.actions.0", "SubTrigger"],
    ["cards", "actions.0.actions.0.target.filter", "Delete"],
    ["action", "actions.0.actions.1", "SubTrigger"],
  ]);
});

it("adds and removes several keys of one part and leaves the original script alone", () => {
  const path = ["effects", 0, "actions", 0];
  const added = changeCustomScriptPart({
    script,
    path,
    changes: { cost: { kind: "payMemory", memory: 1 }, optional: true },
  });
  if (!added.isValid) {
    throw new Error(JSON.stringify(added.problems));
  }
  expect(added.script.effects[0]?.actions[0]).toMatchObject({ kind: "Draw", optional: true });
  const removed = changeCustomScriptPart({
    script: added.script,
    path,
    changes: { cost: undefined, optional: undefined },
  });
  expect(removed).toEqual({ isValid: true, script });
  expect(changeCustomScriptPart({ script, path, changes: { nonsense: 1 } }).isValid).toBe(false);
});
