import type { CustomCardDefinition } from "#shared/customCards/CustomCardDefinition";
import type { CustomCardFacts } from "#shared/customCards/CustomCardFacts";
import type { CustomCardIdentity } from "#shared/customCards/CustomCardIdentity";
import { customCardLimits } from "#shared/customCards/customCardLimits";
import { formatCustomCardId } from "#shared/customCards/formatCustomCardId";
import { formatCustomCardSet } from "#shared/customCards/formatCustomCardSet";
import { CardKind } from "#shared/schema/enums";

type Params = { facts: CustomCardFacts; identity: CustomCardIdentity };

export function buildCustomCardDefinition({ facts, identity }: Params): CustomCardDefinition {
  const {
    name,
    kind,
    form,
    playCost = -1,
    dp = 0,
    optionName,
    optionEffectText,
    optionColors,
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
    ...(form !== undefined && { forms: [form] }),
    ...(optionName !== undefined && {
      isDualCard: true,
      dualEffect: optionName,
      optionEffect: optionEffectText,
      optionColorRequirements: optionColors,
    }),
    maxCountInDeck: customCardLimits.copiesPerDeck,
    custom: identity,
  };
}
