import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { customCardFieldsByKind } from "@aegis/shared/customCards/customCardFieldsByKind";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { CardKind } from "@aegis/shared/schema/enums";
import { isDualDraft } from "@/customCards/editor/draft/isDualDraft";

export function getPrintedFacts(facts: CustomCardFacts): CustomCardFacts {
  const {
    level,
    playCost = 0,
    dp = 0,
    evoCosts,
    form,
    attributes,
    inheritedEffectText,
    securityEffectText,
    optionName,
    optionEffectText,
    optionColors,
    ...common
  } = facts;
  const fields = customCardFieldsByKind[facts.kind];
  const digimonLevel = Math.max(level ?? 0, customCardLimits.digimonLevelMin);
  return {
    ...common,
    ...(fields.includes("level") && {
      level: facts.kind === CardKind.DigiEgg ? customCardLimits.digiEggLevel : digimonLevel,
    }),
    ...(fields.includes("playCost") && { playCost }),
    ...(fields.includes("dp") && { dp }),
    ...(fields.includes("form") && form !== undefined && { form }),
    evoCosts: fields.includes("evoCosts") ? evoCosts : [],
    attributes: fields.includes("attributes") ? attributes : [],
    ...(isDualDraft(facts)
      ? { optionName, optionEffectText, optionColors }
      : { inheritedEffectText, securityEffectText }),
  };
}
