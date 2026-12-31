import { colorNames } from "#api/customCards/suggestion/colorNames";

type Params = { color: string; variation: 1 | 2 };

export function shiftColor({ color, variation }: Params): string {
  const position = colorNames.findIndex((name) => name === color.toLowerCase());
  const shifted = colorNames[(position + variation) % colorNames.length] ?? color;
  return /^[A-Z]/.test(color) ? `${shifted.charAt(0).toUpperCase()}${shifted.slice(1)}` : shifted;
}
