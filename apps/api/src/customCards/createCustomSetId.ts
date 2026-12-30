import { randomInt } from "node:crypto";
import { customSetIdAlphabet } from "@aegis/shared/customCards/customSetIdAlphabet";

export function createCustomSetId(): string {
  return Array.from({ length: 8 }, () => customSetIdAlphabet.charAt(randomInt(customSetIdAlphabet.length))).join("");
}
