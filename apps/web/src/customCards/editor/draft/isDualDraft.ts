import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { CardKind } from "@aegis/shared/schema/enums";

export function isDualDraft({ kind, optionName }: Pick<CustomCardFacts, "kind" | "optionName">): boolean {
  return kind === CardKind.Digimon && optionName !== undefined;
}
