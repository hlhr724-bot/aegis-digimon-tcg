export const scriptRequirementKeys = [
  "digivolutionRequirement",
  "dnaDigivolveRequirement",
  "appFusionRequirement",
  "assemblyRequirement",
  "digiXrosRequirement",
] as const;

export type ScriptRequirementKey = (typeof scriptRequirementKeys)[number];
