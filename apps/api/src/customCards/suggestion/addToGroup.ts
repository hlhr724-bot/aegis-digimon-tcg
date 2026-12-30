type Params<Item> = { groups: Map<string, Item[]>; key: string; item: Item };

export function addToGroup<Item>({ groups, key, item }: Params<Item>): void {
  const group = groups.get(key);
  if (group === undefined) {
    groups.set(key, [item]);
  } else {
    group.push(item);
  }
}
