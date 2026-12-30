import { isCustomSetCode } from "@aegis/shared/customCards/isCustomSetCode";

const SUGGESTED_LENGTH = 3;

function dropInnerVowels(word: string): string {
  return word.slice(0, 1) + word.slice(1).replace(/[AEIOU]/g, "");
}

export function suggestSetCode(name: string): string {
  const words = name
    .toUpperCase()
    .replace(/[^A-Z ]/g, "")
    .split(" ")
    .filter(Boolean);
  const [first = "", second] = words;
  const letters =
    words.length > 2
      ? words.map((word) => word.slice(0, 1)).join("")
      : `${second ? first.slice(0, 1) : ""}${dropInnerVowels(second ?? first)}`;
  const setCode = letters.slice(0, SUGGESTED_LENGTH);
  return isCustomSetCode(setCode) ? setCode : "";
}
