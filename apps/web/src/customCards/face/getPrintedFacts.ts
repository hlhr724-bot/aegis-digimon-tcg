import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { customCardFieldsByKind } from "@aegis/shared/customCards/customCardFieldsByKind";

export function getPrintedFacts(facts: CustomCardFacts): CustomCardFacts {
  const fields = customCardFieldsByKind[facts.kind];
  const isDual = fields.includes("optionName") && facts.optionName !== undefined;
  return {
    ...facts,
    level: fields.includes("level") ? facts.level : undefined,
    playCost: fields.includes("playCost") ? facts.playCost : undefined,
    dp: fields.includes("dp") ? facts.dp : undefined,
    evoCosts: fields.includes("evoCosts") ? facts.evoCosts : [],
    form: fields.includes("form") ? facts.form : undefined,
    attributes: fields.includes("attributes") ? facts.attributes : [],
    ...(isDual
      ? { inheritedEffectText: undefined, securityEffectText: undefined }
      : { optionName: undefined, optionEffectText: undefined, optionColors: undefined }),
  };
}
