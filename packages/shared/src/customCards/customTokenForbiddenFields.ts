import type { CustomCardFacts } from "#shared/customCards/CustomCardFacts";

export const customTokenForbiddenFields = [
  "overflowMemory",
  "evoCosts",
  "inheritedEffectText",
  "securityEffectText",
  "optionName",
  "optionEffectText",
  "optionColors",
  "linkDp",
  "linkRequirementText",
  "linkEffectText",
  "maxCountInDeck",
] as const satisfies readonly (keyof CustomCardFacts)[];
