import { addToGroup } from "#api/customCards/suggestion/addToGroup";

export function groupBy<Item>(items: readonly Item[], getKey: (item: Item) => string): Item[][] {
  const groups = new Map<string, Item[]>();
  for (const item of items) {
    addToGroup({ groups, key: getKey(item), item });
  }
  return [...groups.values()];
}
