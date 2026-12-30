import { faceUpSecurityLabel } from "#shared/customCards/faceUpSecurityLabel";

const pattern = new RegExp(`^\\s*${faceUpSecurityLabel}`, "i");

export function isFaceUpSecuritySentence(text: string): boolean {
  return pattern.test(text);
}
