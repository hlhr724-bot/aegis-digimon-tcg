import type { OfficialFormat } from "#api/customCards/formats/OfficialFormat";

export const FormatSupport = {
  EVERY_VALUE: { name: "EVERY_VALUE", value: "everyValue" },
  KEEPS_ONE: { name: "KEEPS_ONE", value: "keepsPrintedOne" },
  REPEATS_TOGETHER: { name: "REPEATS_TOGETHER", value: "repeatsTogether" },
  FIXED: { name: "FIXED", value: "fixed" },
  OWN_TEXT: { name: "OWN_TEXT", value: "ownTextOnly" },
  NONE: { name: "NONE", value: "none" },
} as const;

export type FormatSupport = (typeof FormatSupport)[keyof typeof FormatSupport]["value"];

export interface FormatVariation {
  text: string;
  script: string;
  isFaithful: boolean;
}

export interface FormatCheck extends OfficialFormat {
  support: FormatSupport;
  script: string | null;
  variations: FormatVariation[];
}
