import { bindInPrintedOrder } from "#api/customCards/suggestion/bindInPrintedOrder";
import type { ClauseValue } from "#api/customCards/suggestion/ClauseTemplate";
import { findDerivedRule } from "#api/customCards/suggestion/findDerivedRule";
import { findSlotMeaning } from "#api/customCards/suggestion/findSlotMeaning";
import { getSlotRole } from "#api/customCards/suggestion/getSlotRole";
import { groupBy } from "#api/customCards/suggestion/groupBy";
import { hasSameClauseValue } from "#api/customCards/suggestion/hasSameClauseValue";
import { isPrintedLeaf } from "#api/customCards/suggestion/isPrintedLeaf";
import type { LeafRole } from "#api/customCards/suggestion/LeafRole";
import type { LearnedWording, SlotBinding } from "#api/customCards/suggestion/LearnedTemplate";
import { listColorCountSlots } from "#api/customCards/suggestion/listColorCountSlots";
import { listMeaningfulLeaves } from "#api/customCards/suggestion/listMeaningfulLeaves";
import type { MeaningfulLeaf, SlotMeanings } from "#api/customCards/suggestion/SlotMeaning";

type Params = {
  source: LearnedWording;
  values: readonly ClauseValue[];
  contexts: readonly (readonly string[])[];
  meanings: SlotMeanings;
};
type Slot = {
  slot: number;
  printed: ClauseValue;
  value: ClauseValue | undefined;
  role: LeafRole;
  meaning?: string;
};
type SameValueParams = Pick<Params, "contexts" | "meanings"> & {
  slots: readonly Slot[];
  leaves: readonly MeaningfulLeaf[];
};

export function bindWordingValues({ source, values, contexts, meanings }: Params): SlotBinding[] | undefined {
  const { derived } = source;
  const leaves = listMeaningfulLeaves(source.piece).filter(
    ({ path, value }) => findDerivedRule({ derived, path, value }) === undefined,
  );
  const keywordTexts = JSON.stringify(source.piece.effects.map(({ keywords }) => keywords ?? [])).toLowerCase();
  const slots = source.values.map((printed, slot): Slot => ({
    slot,
    printed,
    value: values[slot],
    role: getSlotRole(contexts[slot] ?? []),
  }));
  const colorSlots = listColorCountSlots({ piece: source.piece, contexts }).map(({ slot }) => slot);
  const writtenSlots = slots.filter(({ slot }) => !derived?.unwritten?.includes(slot) && !colorSlots.includes(slot));
  const getWrittenName = (printed: ClauseValue) =>
    leaves.some(({ value }) => hasSameClauseValue(value, printed))
      ? printed
      : (source.values.find((other) => isPrintedLeaf({ value: other, printed })) ?? printed);
  const bindings = groupBy(writtenSlots, ({ printed }) => JSON.stringify(getWrittenName(printed)).toLowerCase()).map(
    (sameSlots) => {
      const printed = sameSlots[0]?.printed ?? 0;
      const isPrintedElsewhere = (value: ClauseValue) =>
        !hasSameClauseValue(value, printed) && source.values.some((other) => hasSameClauseValue(other, value));
      const sameLeaves = leaves.filter(({ value }) => isPrintedLeaf({ value, printed }) && !isPrintedElsewhere(value));
      if (sameSlots.every((slot) => hasSameClauseValue(slot.printed, slot.value))) {
        return [];
      }
      if (printed === 0 || sameSlots.some(({ value }) => value === undefined || value === 0)) {
        return undefined;
      }
      if (sameLeaves.length === 0) {
        return keywordTexts.includes(`[${String(printed).toLowerCase()}]`) ? [] : undefined;
      }
      return sameSlots.length === 1 && printed !== 1
        ? sameSlots.flatMap(({ slot }) => sameLeaves.map(({ path, sign }) => ({ path, slot, sign })))
        : (bindSameValue({ slots: sameSlots, leaves: sameLeaves, contexts, meanings }) ??
            bindSameValue({ slots: sameSlots, leaves: sameLeaves.map(byAction), contexts, meanings }) ??
            bindInPrintedOrder({ slots: sameSlots, leaves: sameLeaves }));
    },
  );
  return bindings.every((found) => found !== undefined) ? bindings.flat() : undefined;
}

function byAction(leaf: MeaningfulLeaf): MeaningfulLeaf {
  return { ...leaf, meaning: leaf.actionMeaning };
}

function bindSameValue({ slots, leaves, contexts, meanings }: SameValueParams): SlotBinding[] | undefined {
  const chosen = leaves.filter(({ follows }) => follows === undefined);
  const known = nameSlots({ slots, contexts, meanings, candidates: new Set(chosen.map(({ meaning }) => meaning)) });
  const claimed = new Set(known.map(({ meaning }) => meaning));
  const isImplied = ({ meaning }: MeaningfulLeaf) => slots[0]?.printed === 1 && !/(?:^|>)cost\//.test(meaning);
  if (chosen.some((leaf) => !claimed.has(leaf.meaning) && !isImplied(leaf))) {
    return undefined;
  }
  const bindings: SlotBinding[] = [];
  for (const group of groupBy(known, ({ meaning }) => String(meaning))) {
    const found = pairSlots({ slots: group, leaves: chosen.filter(({ meaning }) => meaning === group[0]?.meaning) });
    if (found === undefined) {
      return undefined;
    }
    bindings.push(...found);
  }
  for (const { path, sign, follows } of leaves.filter((leaf) => leaf.follows !== undefined)) {
    const followed = bindings.find((binding) => binding.path === follows);
    if (followed !== undefined) {
      bindings.push({ path, slot: followed.slot, sign });
    }
  }
  return bindings;
}

type NameParams = Omit<SameValueParams, "leaves"> & { candidates: ReadonlySet<string> };

function nameSlots({ slots, contexts, meanings, candidates }: NameParams): Slot[] {
  const [onlyMeaning] = candidates;
  if (candidates.size === 1) {
    return slots.map((slot) => ({ ...slot, meaning: onlyMeaning }));
  }
  const named = slots.map((slot) => ({
    ...slot,
    meaning: findSlotMeaning({ contexts: contexts[slot.slot] ?? [], candidates, meanings }),
  }));
  const [remaining, ...others] = [...candidates].filter((candidate) =>
    named.every(({ meaning }) => meaning !== candidate),
  );
  return others.length === 0 ? named.map((slot) => ({ ...slot, meaning: slot.meaning ?? remaining })) : named;
}

function pairSlots({ slots, leaves }: Pick<SameValueParams, "slots" | "leaves">): SlotBinding[] | undefined {
  const [first] = slots;
  const byEffect = groupBy(leaves, ({ effect }) => effect);
  const isPaired = byEffect.every((group) => group.length === slots.length);
  const hasOneValue = slots.every(({ value }) => hasSameClauseValue(value, first?.value));
  if (first === undefined || leaves.length === 0 || (!isPaired && (!hasOneValue || first.printed === 1))) {
    return undefined;
  }
  return byEffect.flatMap((group) =>
    group.map(({ path, sign }, position) => ({ path, slot: (slots[isPaired ? position : 0] ?? first).slot, sign })),
  );
}
