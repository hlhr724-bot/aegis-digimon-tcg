import { colorWords } from "#api/customCards/suggestion/colorWords";

export function removeColorWords(text: string): string {
  return text.replace(colorWords, "color");
}
