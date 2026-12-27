import { getCardDefinition } from "@aegis/shared/cards/registry";
import { CardKind } from "@aegis/shared/schema/enums";
import type { Permanent } from "@aegis/shared/schema/Permanent";

const SUPPORT_KIND_ORDER = [CardKind.Tamer, CardKind.Option] as const;

export function getSupportKindRank(permanent: Permanent): number | undefined {
  const kinds = getCardDefinition(permanent.topCard?.cardId ?? "")?.kinds ?? [];
  if (kinds.includes(CardKind.Digimon) || kinds.includes(CardKind.DigiEgg)) {
    return undefined;
  }
  const rank = SUPPORT_KIND_ORDER.findIndex((kind) => kinds.includes(kind));
  return rank < 0 ? undefined : rank;
}
