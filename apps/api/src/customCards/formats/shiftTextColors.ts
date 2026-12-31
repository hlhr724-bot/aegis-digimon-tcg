import { shiftColor } from "#api/customCards/formats/shiftColor";
import { colorNames } from "#api/customCards/suggestion/colorNames";

type Params = { text: string; variation: 1 | 2 };

const name = String.raw`\[[^\]]*\]`;
const tokenFacts = String.raw`\([^()]*\btokens are\b[^()]*\)|\(digimon\/(?:[^()]|\([^()]*\))*\)`;
const colorOutsideNames = new RegExp(`${name}|${tokenFacts}|\\b(${colorNames.join("|")})\\b`, "gi");

export function shiftTextColors({ text, variation }: Params): string {
  return text.replace(colorOutsideNames, (printed, color: string | undefined) =>
    color === undefined ? printed : shiftColor({ color, variation }),
  );
}
