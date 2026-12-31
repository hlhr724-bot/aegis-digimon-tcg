import type { CardDefinition } from "@aegis/shared/cards/types";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { isOptionSideEffect } from "@aegis/shared/customCards/isOptionSideEffect";
import type { CardEffect } from "@aegis/shared/effects/ir/card";
import { PRINTED_TIMING_LABELS } from "@aegis/shared/effects/printedClauses";
import type { CardTextClause } from "#api/customCards/suggestion/CardTextClause";
import { splitCardText } from "#api/customCards/suggestion/splitCardText";

type Params = {
  definition: Pick<
    CardDefinition,
    "effectText" | "inheritedEffectText" | "securityEffectText" | "optionEffect" | "linkEffect"
  > &
    Partial<Pick<CardDefinition, "kinds" | "isDualCard">>;
  effects: readonly CardEffect[];
};
type CardSection = { section: CustomTextSection; clauses: CardTextClause[]; effects: CardEffect[] };

const { EFFECT, INHERITED, SECURITY, OPTION, LINK } = CustomTextSection;

export function listCardSections({ definition, effects }: Params): CardSection[] {
  const clausesBySection = {
    [EFFECT.value]: splitCardText(definition.effectText ?? ""),
    [INHERITED.value]: splitCardText(definition.inheritedEffectText ?? ""),
    [SECURITY.value]: splitCardText(definition.securityEffectText ?? ""),
    [OPTION.value]: splitCardText(definition.optionEffect ?? ""),
    [LINK.value]: splitCardText(definition.linkEffect ?? ""),
  };
  const listLabels = (section: CustomTextSection) => new Set(clausesBySection[section].flatMap(({ labels }) => labels));
  const securityLabels = listLabels(SECURITY.value);
  const effectLabels = listLabels(EFFECT.value);
  const sectionOf = (effect: CardEffect): CustomTextSection => {
    if (effect.isInherited) {
      return INHERITED.value;
    }
    if (effect.isLinked) {
      return LINK.value;
    }
    if (definition.isDualCard && isOptionSideEffect(effect)) {
      return OPTION.value;
    }
    const label = PRINTED_TIMING_LABELS[effect.trigger];
    const isSecurity = effect.isSecurity || (label !== undefined && !effectLabels.has(label));
    return isSecurity && label !== undefined && securityLabels.has(label) ? SECURITY.value : EFFECT.value;
  };
  return Object.values(CustomTextSection).map(({ value: section }) => ({
    section,
    clauses: clausesBySection[section],
    effects: effects.filter((effect) => sectionOf(effect) === section),
  }));
}
