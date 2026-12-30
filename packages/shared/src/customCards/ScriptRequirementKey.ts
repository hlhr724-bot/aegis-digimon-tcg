export const scriptRequirementKeys = [
  "digivolutionRequirement",
  "baseGrantedDigivolve",
  "dnaDigivolveRequirement",
  "appFusionRequirement",
  "assemblyRequirement",
  "digiXrosRequirement",
] as const;

export type ScriptRequirementKey = (typeof scriptRequirementKeys)[number];
