type Params = { overflowMemory: number };

export function getAceOverflowReminder({ overflowMemory }: Params): readonly [string, string] {
  return [
    "(As this card moves from the field or",
    `under a card to an area other than those, lose ${overflowMemory} memory.)`,
  ];
}
