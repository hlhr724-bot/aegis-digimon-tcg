import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { CardKind } from "@aegis/shared/schema/enums";

type Params = Pick<CustomCardFacts, "kind" | "isToken" | "optionName">;

export function isDualDraft({ kind, isToken, optionName }: Params): boolean {
  return kind === CardKind.Digimon && !isToken && optionName !== undefined;
}
