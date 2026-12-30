import type { CustomCardDefinition } from "#shared/customCards/CustomCardDefinition";
import type { CustomCardFacts } from "#shared/customCards/CustomCardFacts";
import type { CustomCardIdentity } from "#shared/customCards/CustomCardIdentity";
import { customCardLimits } from "#shared/customCards/customCardLimits";
import { formatCustomCardId } from "#shared/customCards/formatCustomCardId";
import { formatCustomCardSet } from "#shared/customCards/formatCustomCardSet";
import { hasPrintedCopyLimit } from "#shared/customCards/hasPrintedCopyLimit";
import { CardKind } from "#shared/schema/enums";

type Params = { facts: CustomCardFacts; identity: CustomCardIdentity };

export function buildCustomCardDefinition({ facts, identity }: Params): CustomCardDefinition {
  const {
    name,
    creatorName,
    kind,
    form,
    secondForm,
    playCost = -1,
    dp = 0,
    optionName,
    optionEffectText,
    optionColors,
    linkRequirementText,
    linkEffectText,
    maxCountInDeck: chosenCopyLimit = hasPrintedCopyLimit(facts.effectText)
      ? customCardLimits.copiesPerDeckRaised
      : customCardLimits.copiesPerDeck,
    ...printedFacts
  } = facts;
  return {
    ...printedFacts,
    cardId: formatCustomCardId(identity),
    set: formatCustomCardSet(identity),
    nameEn: name,
    kinds: optionName === undefined ? [kind] : [kind, CardKind.Option],
    playCost,
    dp,
    ...(printedFacts.overflowMemory !== undefined && { isAce: true }),
    ...(form !== undefined && { forms: secondForm === undefined ? [form] : [form, secondForm] }),
    ...(optionName !== undefined && {
      isDualCard: true,
      dualEffect: optionName,
      optionEffect: optionEffectText,
      optionColorRequirements: optionColors,
    }),
    ...(linkRequirementText !== undefined && { linkRequirement: linkRequirementText }),
    ...(linkEffectText !== undefined && { linkEffect: linkEffectText }),
    maxCountInDeck: facts.isToken ? 0 : chosenCopyLimit,
    custom: creatorName ? { ...identity, creatorName } : identity,
  };
}
