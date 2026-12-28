export const CustomCardTemplateShape = {
  DIGIMON: { name: "DIGIMON", value: "digimon" },
  DIGIMON_TALL: { name: "DIGIMON_TALL", value: "digimon-tall" },
  ACE: { name: "ACE", value: "ace" },
  DUAL: { name: "DUAL", value: "dual" },
  DIGI_EGG: { name: "DIGI_EGG", value: "egg" },
  TAMER: { name: "TAMER", value: "tamer" },
  OPTION: { name: "OPTION", value: "option" },
} as const;

export type CustomCardTemplateShape = (typeof CustomCardTemplateShape)[keyof typeof CustomCardTemplateShape]["value"];
