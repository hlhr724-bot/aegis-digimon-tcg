import { byHandTriggers } from "#shared/customCards/script/byHandTriggers";
import type { ScriptNode } from "#shared/customCards/script/checkScriptGrammar";
import type { CustomScriptPath, CustomScriptProblem } from "#shared/customCards/script/CustomScriptProblem";
import { CustomScriptProblemCode } from "#shared/customCards/script/CustomScriptProblemCode";

function isActionOfEffect({ path, effectPath }: { path: CustomScriptPath; effectPath: CustomScriptPath }): boolean {
  return (
    path.length === effectPath.length + 2 &&
    path[effectPath.length] === "actions" &&
    effectPath.every((segment, index) => segment === path[index])
  );
}

export function findByHandProblems(nodes: readonly ScriptNode[]): CustomScriptProblem[] {
  const effects = nodes.filter(({ familyName, path }) => familyName === "CardEffect" && path.length === 2);
  const byHandActions = nodes.filter(
    ({ familyName, value }) => familyName === "Action" && value.kind === "ResolveByHand",
  );
  return byHandActions.flatMap(({ path }): CustomScriptProblem[] => {
    const effect = effects.find((candidate) => isActionOfEffect({ path, effectPath: candidate.path }));
    if (effect === undefined || !Array.isArray(effect.value.actions) || effect.value.actions.length !== 1) {
      return [{ code: CustomScriptProblemCode.UNSUPPORTED_COMBINATION.value, path }];
    }
    if (!byHandTriggers.some((trigger) => trigger === effect.value.trigger)) {
      return [
        {
          code: CustomScriptProblemCode.UNKNOWN_VALUE.value,
          path: [...effect.path, "trigger"],
          expected: { values: [...byHandTriggers] },
        },
      ];
    }
    return effect.value.description === undefined
      ? [{ code: CustomScriptProblemCode.MISSING_KEY.value, path: effect.path, expected: { keys: ["description"] } }]
      : [];
  });
}
