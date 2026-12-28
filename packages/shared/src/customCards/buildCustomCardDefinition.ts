import type { CustomCardDefinition } from "#shared/customCards/CustomCardDefinition";
import type { CustomCardFacts } from "#shared/customCards/CustomCardFacts";
import type { CustomCardIdentity } from "#shared/customCards/CustomCardIdentity";
import { customCardLimits } from "#shared/customCards/customCardLimits";
import { formatCustomCardId } from "#shared/customCards/formatCustomCardId";
import { formatCustomCardSet } from "#shared/customCards/formatCustomCardSet";

type Params = { facts: CustomCardFacts; identity: CustomCardIdentity };

export function buildCustomCardDefinition({ facts, identity }: Params): CustomCardDefinition {
  const { name, kind, form, playCost = -1, dp = 0, ...printedFacts } = facts;
  return {
    ...printedFacts,
    cardId: formatCustomCardId(identity),
    set: formatCustomCardSet(identity),
    nameEn: name,
    kinds: [kind],
    playCost,
    dp,
    ...(form !== undefined && { forms: [form] }),
    maxCountInDeck: customCardLimits.copiesPerDeck,
    custom: identity,
  };
}
