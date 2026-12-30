import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { customCardFieldsByKind } from "@aegis/shared/customCards/customCardFieldsByKind";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { CardKind } from "@aegis/shared/schema/enums";
import { isDualDraft } from "@/customCards/editor/draft/isDualDraft";
import { isLinkDraft } from "@/customCards/editor/draft/isLinkDraft";
import { isTokenDraft } from "@/customCards/editor/draft/isTokenDraft";
import { listDraftFields } from "@/customCards/editor/draft/listDraftFields";

function getPrintedLevel({ kind, level }: CustomCardFacts): number | undefined {
  if (level === undefined || !customCardFieldsByKind[kind].includes("level")) {
    return undefined;
  }
  return kind === CardKind.DigiEgg ? customCardLimits.digiEggLevel : Math.max(level, customCardLimits.digimonLevelMin);
}

export function getPrintedFacts(facts: CustomCardFacts): CustomCardFacts {
  const {
    level: _draftLevel,
    overflowMemory: draftOverflow,
    playCost: draftPlayCost,
    isToken: _draftToken,
    maxCountInDeck,
    dp = 0,
    evoCosts,
    form,
    secondForm,
    attributes,
    inheritedEffectText,
    securityEffectText,
    optionName,
    optionEffectText,
    optionColors,
    linkDp,
    linkRequirementText,
    linkEffectText,
    ...common
  } = facts;
  const fields = listDraftFields(facts);
  const isToken = isTokenDraft(facts);
  const playCost = isToken ? draftPlayCost : (draftPlayCost ?? 0);
  const level = getPrintedLevel(facts);
  const isDual = isDualDraft(facts);
  const isLink = isLinkDraft(facts);
  const overflowMemory = fields.includes("overflowMemory") && !isDual ? draftOverflow : undefined;
  return {
    ...common,
    ...(isToken && { isToken }),
    ...(!isToken && maxCountInDeck !== undefined && { maxCountInDeck }),
    ...(level !== undefined && { level }),
    ...(overflowMemory !== undefined && { overflowMemory }),
    ...(fields.includes("playCost") && playCost !== undefined && { playCost }),
    ...(fields.includes("dp") && { dp }),
    ...(fields.includes("form") && form !== undefined && { form }),
    ...(fields.includes("secondForm") && secondForm !== undefined && { secondForm }),
    evoCosts: fields.includes("evoCosts") && level !== undefined ? evoCosts : [],
    attributes: fields.includes("attributes") ? attributes : [],
    ...(isDual && { optionName, optionEffectText, optionColors }),
    ...(isLink && { linkDp, linkRequirementText, linkEffectText }),
    ...(!isDual && !isLink && !isToken && { inheritedEffectText }),
    ...(!isDual && !isLink && !isToken && overflowMemory === undefined && { securityEffectText }),
  };
}
