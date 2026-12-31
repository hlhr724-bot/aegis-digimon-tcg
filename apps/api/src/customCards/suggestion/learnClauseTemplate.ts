import { canonicalizeScript } from "#api/customCards/suggestion/canonicalizeScript";
import { getScriptShape } from "#api/customCards/suggestion/getScriptShape";
import { groupBy } from "#api/customCards/suggestion/groupBy";
import { hasSameClauseValue } from "#api/customCards/suggestion/hasSameClauseValue";
import type {
  ClauseObservation,
  LearnedTemplate,
  LearnedWording,
  SlotBinding,
} from "#api/customCards/suggestion/LearnedTemplate";
import { listScriptRules } from "#api/customCards/suggestion/listScriptRules";
import type { ScriptLeaf } from "#api/customCards/suggestion/ScriptLeaf";

export function learnClauseTemplate(observations: readonly ClauseObservation[]): LearnedTemplate {
  const byWording = groupBy(observations, ({ values }) => JSON.stringify(values).toLowerCase()).map((group) => {
    const [largest = []] = groupBy(group, ({ piece }) => JSON.stringify(canonicalizeScript(piece))).sort(
      (first, second) => second.length - first.length,
    );
    return { hasMajority: largest.length * 2 > group.length, wording: createWording(largest) };
  });
  const listWordings = (hasMajority: boolean) =>
    byWording.flatMap((group) => (group.hasMajority === hasMajority ? group.wording : []));
  const wordings = listWordings(true);
  const contested = listWordings(false);
  return { wordings, bindings: findBindings(wordings), ...(contested.length > 0 && { contested }) };
}

function createWording(agreeing: readonly ClauseObservation[]): LearnedWording[] {
  const [first] = agreeing;
  if (first === undefined) {
    return [];
  }
  const { values, piece, derived } = first;
  return [{ values, piece, ...(derived && { derived }), cardIds: agreeing.map(({ cardId }) => cardId) }];
}

function findBindings(wordings: readonly LearnedWording[]): SlotBinding[] | undefined {
  const slots = [...(wordings[0]?.values.keys() ?? [])];
  const varyingSlots = slots.filter((slot) =>
    wordings.some(({ values }) => !hasSameClauseValue(values[slot], wordings[0]?.values[slot])),
  );
  const scripts = wordings.map(({ piece }) => listScriptRules(piece));
  const shape = getScriptShape(scripts[0] ?? []);
  if (varyingSlots.length === 0 || scripts.some((rules) => getScriptShape(rules) !== shape)) {
    return undefined;
  }
  const bindings: SlotBinding[] = [];
  for (const [index, { path, value }] of (scripts[0] ?? []).entries()) {
    const leafValues = scripts.map((rules) => rules[index]?.value ?? null);
    if (leafValues.every((other) => other === value)) {
      continue;
    }
    const found = varyingSlots.flatMap((slot): SlotBinding[] => {
      const sign = ([1, -1] as const).find((candidate) =>
        wordings.every(({ values }, wording) =>
          isSlotValue({ leaf: leafValues[wording], value: values[slot], sign: candidate }),
        ),
      );
      return sign === undefined ? [] : [{ path, slot, sign }];
    });
    if (found.length === 0) {
      return undefined;
    }
    bindings.push(...found);
  }
  return varyingSlots.every((slot) => bindings.some((binding) => binding.slot === slot)) ? bindings : undefined;
}

type SlotValueParams = { leaf: ScriptLeaf["value"] | undefined; value: string | number | undefined; sign: 1 | -1 };

function isSlotValue({ leaf, value, sign }: SlotValueParams): boolean {
  if (typeof leaf === "number" && typeof value === "number") {
    return leaf === value * sign;
  }
  return typeof leaf === "string" && typeof value === "string" && sign === 1 && hasSameClauseValue(leaf, value);
}
