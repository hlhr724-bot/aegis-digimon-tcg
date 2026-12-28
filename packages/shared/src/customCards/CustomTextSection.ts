export const CustomTextSection = {
  EFFECT: { name: "EFFECT", value: "effect", textKey: "effectText" },
  INHERITED: { name: "INHERITED", value: "inherited", textKey: "inheritedEffectText" },
  SECURITY: { name: "SECURITY", value: "security", textKey: "securityEffectText" },
  OPTION: { name: "OPTION", value: "option", textKey: "optionEffectText" },
  LINK: { name: "LINK", value: "link", textKey: "linkEffectText" },
} as const;

export type CustomTextSection = (typeof CustomTextSection)[keyof typeof CustomTextSection]["value"];
