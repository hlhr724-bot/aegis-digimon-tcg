import { colorNames } from "#api/customCards/suggestion/colorNames";

export const colorWords = new RegExp(`\\b(?:${colorNames.join("|")})\\b`, "gi");
