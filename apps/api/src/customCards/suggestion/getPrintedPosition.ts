type Params = { path: string; getKind: (path: string) => unknown };

const partsInPrintedOrder = [
  "sourceFilter",
  "triggerFilter",
  "digivolveIntoFilter",
  "fireCondition",
  "optionConditions",
  "condition",
  "keywords",
  "cost",
  "payment",
  "additionalCosts",
  "revealCount",
  "choose",
  "totalCost",
  "count",
  "target",
  "source",
  "filter",
  "chooseFilter",
  "materials",
  "looseMaterials",
  "add",
  "into",
  "orDispositions",
  "underFilter",
  "keyword",
  "amount",
  "reduceCost",
  "costDelta",
  "options",
  "actions",
  "ifFalse",
  "ifTrue",
  "scaling",
];
const lastPartsInPrintedOrder = ["or", "orFilters", "hostFilter"];
const kindsNamedByAmount: ReadonlySet<unknown> = new Set(["DeDigivolve", "TrashDigivolution"]);

export function getPrintedPosition({ path, getKind }: Params): string {
  const words = path.split("/").slice(1);
  return words
    .map((word, depth) => {
      if (/^\d+$/.test(word)) {
        return word.padStart(3, "0");
      }
      const isNamedFirst = word === "amount" && kindsNamedByAmount.has(getKind(`/${words.slice(0, depth).join("/")}`));
      const order = isNamedFirst
        ? 0
        : partsInPrintedOrder.indexOf(word) + 1 ||
          partsInPrintedOrder.length + lastPartsInPrintedOrder.indexOf(word) + 2;
      return `${String(order).padStart(3, "0")}${word}`;
    })
    .join("/");
}
