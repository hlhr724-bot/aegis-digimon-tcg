export const CustomCardTextBlock = {
  NAME: { name: "NAME", value: "name" },
  TRAITS: { name: "TRAITS", value: "traits" },
  EFFECT: { name: "EFFECT", value: "effectText" },
  INHERITED_EFFECT: { name: "INHERITED_EFFECT", value: "inheritedEffectText" },
  SECURITY_EFFECT: { name: "SECURITY_EFFECT", value: "securityEffectText" },
  OPTION_NAME: { name: "OPTION_NAME", value: "optionName" },
  OPTION_EFFECT: { name: "OPTION_EFFECT", value: "optionEffectText" },
} as const;

export type CustomCardTextBlock = (typeof CustomCardTextBlock)[keyof typeof CustomCardTextBlock]["value"];
