import { shiftColor } from "#api/customCards/formats/shiftColor";
import { colorNames } from "#api/customCards/suggestion/colorNames";

type Params = { script: string; variation: 1 | 2 };

const colorValue = new RegExp(`^(otherThan)?(${colorNames.join("|")})$`, "i");

export function shiftScriptColors({ script, variation }: Params): string {
  const shifted = JSON.parse(script, (_, value: unknown) =>
    typeof value === "string"
      ? value.replace(colorValue, (_match, start = "", color: string) => `${start}${shiftColor({ color, variation })}`)
      : value,
  ) as unknown;
  return JSON.stringify(shifted);
}
