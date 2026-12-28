export const CustomCardTemplateShape = {
  DIGIMON: { name: "DIGIMON", value: "digimon" },
  DIGIMON_TALL: { name: "DIGIMON_TALL", value: "digimon-tall" },
  DIGIMON_LINK: { name: "DIGIMON_LINK", value: "digimon-link" },
  ACE: { name: "ACE", value: "ace" },
  DUAL: { name: "DUAL", value: "dual" },
  DIGI_EGG: { name: "DIGI_EGG", value: "egg" },
  TAMER: { name: "TAMER", value: "tamer" },
  OPTION: { name: "OPTION", value: "option" },
  OPTION_LINK: { name: "OPTION_LINK", value: "option-link" },
} as const;

export type CustomCardTemplateShape = (typeof CustomCardTemplateShape)[keyof typeof CustomCardTemplateShape]["value"];
