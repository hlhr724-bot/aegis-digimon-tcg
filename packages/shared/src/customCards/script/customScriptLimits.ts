import { customCardLimits } from "#shared/customCards/customCardLimits";

export const customScriptLimits = {
  compactJsonMaxBytes: customCardLimits.scriptMaxBytes,
  textMaxLength: 64 * 1024,
  depthMax: 20,
  partsMax: 1000,
  reportedProblemsMax: 50,
  nameMaxLength: 60,
  proseMaxLength: 600,
  referenceMaxLength: 60,
  cardIdMaxLength: 40,
} as const;
