import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import type { TranslationKey } from "@/i18n/translationTypes";

export const pastedFieldKeys = {
  kind: "customCards.editor.details.kind",
  colors: "customCards.editor.details.colors",
  name: "customCards.editor.details.name",
  level: "customCards.editor.details.level",
  playCost: "customCards.editor.details.playCost",
  dp: "customCards.editor.details.dp",
  overflowMemory: "customCards.editor.details.overflow",
  evoCosts: "customCards.editor.evo.title",
  form: "customCards.editor.traits.form",
  secondForm: "customCards.editor.traits.secondForm",
  attributes: "customCards.editor.traits.attributes",
  types: "customCards.editor.traits.types",
  optionName: "customCards.editor.details.optionName",
  optionColors: "customCards.editor.details.optionColors",
  linkDp: "customCards.editor.details.linkDp",
  linkRequirementText: "customCards.editor.details.linkRequirement",
  effectText: "customCards.editor.text.effect",
  inheritedEffectText: "customCards.editor.text.inherited",
  securityEffectText: "customCards.editor.text.security",
  optionEffectText: "customCards.editor.text.option",
  linkEffectText: "library.linkEffect",
} as const satisfies Partial<Record<keyof CustomCardFacts, TranslationKey>>;
