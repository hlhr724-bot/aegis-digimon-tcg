import { addToGroup } from "#api/customCards/suggestion/addToGroup";
import { canonicalizeScript } from "#api/customCards/suggestion/canonicalizeScript";
import { hasSameClauseValue } from "#api/customCards/suggestion/hasSameClauseValue";
import type {
  ClauseObservation,
  LearnedTemplate,
  LearnedWording,
  SlotBinding,
} from "#api/customCards/suggestion/LearnedTemplate";
import { listScriptLeaves } from "#api/customCards/suggestion/listScriptLeaves";
import type { ScriptLeaf } from "#api/customCards/suggestion/ScriptLeaf";

export function learnClauseTemplate(observations: readonly ClauseObservation[]): LearnedTemplate {
  const byWording = groupBy(observations, ({ values }) => JSON.stringify(values).toLowerCase());
  const wordings = byWording.flatMap((group) => {
    const wording = findMajorityWording(group);
    return wording === undefined ? [] : [wording];
  });
  return { wordings, bindings: findBindings(wordings) };
}

function groupBy<Item>(items: readonly Item[], getKey: (item: Item) => string): Item[][] {
  const groups = new Map<string, Item[]>();
  for (const item of items) {
    addToGroup({ groups, key: getKey(item), item });
  }
  return [...groups.values()];
}

function findMajorityWording(group: readonly ClauseObservation[]): LearnedWording | undefined {
  const agreeing = groupBy(group, ({ piece }) => JSON.stringify(canonicalizeScript(piece))).find(
    (observations) => observations.length * 2 > group.length,
  );
  const [first] = agreeing ?? [];
  return first && { ...first, cardIds: (agreeing ?? []).map(({ cardId }) => cardId) };
}

function findBindings(wordings: readonly LearnedWording[]): SlotBinding[] | undefined {
  const slots = [...(wordings[0]?.values.keys() ?? [])];
  const varyingSlots = slots.filter((slot) =>
    wordings.some(({ values }) => !hasSameClauseValue(values[slot], wordings[0]?.values[slot])),
  );
  const scripts = wordings.map(({ piece }) => readRules(piece));
  const shape = getShape(scripts[0] ?? []);
  if (varyingSlots.length === 0 || scripts.some((rules) => getShape(rules) !== shape)) {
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

function readRules(piece: unknown): ScriptLeaf[] {
  return listScriptLeaves({ value: canonicalizeScript(piece) });
}

function getShape(rules: readonly ScriptLeaf[]): string {
  return rules.map(({ path, value }) => `${path}:${typeof value}`).join("\n");
}

type SlotValueParams = { leaf: ScriptLeaf["value"] | undefined; value: string | number | undefined; sign: 1 | -1 };

function isSlotValue({ leaf, value, sign }: SlotValueParams): boolean {
  if (typeof leaf === "number" && typeof value === "number") {
    return leaf === value * sign;
  }
  return typeof leaf === "string" && typeof value === "string" && sign === 1 && hasSameClauseValue(leaf, value);
}
