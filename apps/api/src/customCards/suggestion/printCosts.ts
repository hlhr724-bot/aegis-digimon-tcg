import type { Action } from "@aegis/shared/effects/ir/actions/action";

type Params = { text: string; actions: readonly Action[] };

const printedCost = /\bby (?!your effects,\s*by )[^.:・"]*?(?=,(?!\s*(?:\[|or |and )))/gi;

export function printCosts({ text, actions }: Params): Action[] | undefined {
  const wordings = [...text.matchAll(printedCost)].map(([wording]) => wording);
  let position = 0;
  const printed = JSON.parse(JSON.stringify(actions), (key: string, value: unknown) =>
    key === "cost" && typeof value === "object" && value !== null ? { ...value, raw: wordings[position++] } : value,
  ) as Action[];
  return position === wordings.length ? printed : undefined;
}
