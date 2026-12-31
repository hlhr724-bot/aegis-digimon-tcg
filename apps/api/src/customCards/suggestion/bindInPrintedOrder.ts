import type { ClauseValue } from "#api/customCards/suggestion/ClauseTemplate";
import { groupBy } from "#api/customCards/suggestion/groupBy";
import { hasSameClauseValue } from "#api/customCards/suggestion/hasSameClauseValue";
import type { LeafRole } from "#api/customCards/suggestion/LeafRole";
import type { SlotBinding } from "#api/customCards/suggestion/LearnedTemplate";
import type { MeaningfulLeaf } from "#api/customCards/suggestion/SlotMeaning";

type Slot = { slot: number; printed: ClauseValue; value: ClauseValue | undefined; role: LeafRole };
type Params = { slots: readonly Slot[]; leaves: readonly MeaningfulLeaf[] };
type RoleParams = Params & { isUnprinted: boolean };

const linkKeys = ["follows", "repeats", "carries"] as const;
const rolesWithUnprintedOne: ReadonlySet<LeafRole> = new Set(["amount", "stackedCards", "choice", "implied"]);

export function bindInPrintedOrder({ slots, leaves }: Params): SlotBinding[] | undefined {
  const isOne = slots[0]?.printed === 1;
  const inOrder = leaves
    .filter(({ role }) => role !== "implied")
    .sort((first, second) => (first.position < second.position ? -1 : 1));
  const getRole = (role: LeafRole): LeafRole => (isOne || role === "host" ? role : "count");
  const roles = new Set([...slots, ...inOrder].map(({ role }) => getRole(role)));
  const isUnprintedOne = (role: LeafRole) =>
    rolesWithUnprintedOne.has(role) || (role === "count" && slots.every((slot) => slot.role !== "count"));

  for (const count of linkKeys.keys()) {
    const usedLinks = linkKeys.slice(0, count + 1);
    const getLink = (leaf: MeaningfulLeaf) => usedLinks.map((key) => leaf[key]).find((path) => path !== undefined);
    const own = inOrder.filter((leaf) => getLink(leaf) === undefined);
    const paired = [...roles].map((role) =>
      pairRole({
        slots: slots.filter((slot) => getRole(slot.role) === role),
        leaves: own.filter((leaf) => getRole(leaf.role) === role),
        isUnprinted: isOne && isUnprintedOne(role),
      }),
    );
    if (paired.every((found) => found !== undefined)) {
      const slotByPath = new Map(paired.flat().map(({ path, slot }) => [path, slot]));
      return inOrder.flatMap(({ path, sign }) => {
        const slot = findSlot({ path, slotByPath, leaves: inOrder, getLink });
        return slot === undefined ? [] : [{ path, slot, sign }];
      });
    }
  }
  return undefined;
}

type FindSlotParams = {
  path: string;
  slotByPath: ReadonlyMap<string, number>;
  leaves: readonly MeaningfulLeaf[];
  getLink: (leaf: MeaningfulLeaf) => string | undefined;
};

function findSlot({ path, slotByPath, leaves, getLink }: FindSlotParams): number | undefined {
  const visited = new Set<string>();
  let current: string | undefined = path;
  while (current !== undefined && !visited.has(current)) {
    const slot = slotByPath.get(current);
    if (slot !== undefined) {
      return slot;
    }
    visited.add(current);
    const leaf = leaves.find((other) => other.path === current);
    current = leaf && getLink(leaf);
  }
  return undefined;
}

function pairRole({ slots, leaves, isUnprinted }: RoleParams): SlotBinding[] | undefined {
  const [first] = slots;
  if (first === undefined) {
    return leaves.length === 0 || isUnprinted ? [] : undefined;
  }
  if (leaves.length === 0) {
    return slots.every(({ printed, value }) => hasSameClauseValue(printed, value)) ? [] : undefined;
  }
  const byEffect = groupBy(leaves, ({ effect }) => effect);
  if (byEffect.every((group) => group.length === slots.length)) {
    return byEffect.flatMap((group) =>
      group.map(({ path, sign }, position) => ({ path, sign, slot: (slots[position] ?? first).slot })),
    );
  }
  const hasOneValue = slots.every(({ value }) => hasSameClauseValue(value, first.value));
  const isShared = slots.length > 1 || new Set(leaves.map(({ alternative }) => alternative)).size === 1;
  return hasOneValue && isShared ? leaves.map(({ path, sign }) => ({ path, sign, slot: first.slot })) : undefined;
}
