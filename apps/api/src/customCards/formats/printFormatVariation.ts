import type { OfficialFormat } from "#api/customCards/formats/OfficialFormat";
import type { ClauseValue } from "#api/customCards/suggestion/ClauseTemplate";
import { hasSameClauseValue } from "#api/customCards/suggestion/hasSameClauseValue";
import { printClauseTemplate } from "#api/customCards/suggestion/printClauseTemplate";
import { readClauseTemplate } from "#api/customCards/suggestion/readClauseTemplate";

type Params = {
  format: Pick<OfficialFormat, "text" | "template" | "values">;
  newValues: readonly ClauseValue[];
  reminders: ReadonlySet<string>;
};

export function printFormatVariation({ format, newValues, reminders }: Params): string {
  let slot = 0;
  const text = format.text.replace(/\[([^\]]*)\]|\d+/g, (token, name: string | undefined) => {
    const value = newValues[slot];
    if (value === undefined || !hasSameClauseValue(format.values[slot], name?.trim() ?? Number(token))) {
      return token;
    }
    slot += 1;
    return typeof value === "number" ? String(value) : `[${value}]`;
  });
  const printed = readClauseTemplate({ text, reminders });
  const isPrinted =
    printed.template === format.template &&
    printed.values.length === newValues.length &&
    printed.values.every((value, position) => hasSameClauseValue(value, newValues[position]));
  return isPrinted ? text : printClauseTemplate({ template: format.template, values: [...newValues] });
}
