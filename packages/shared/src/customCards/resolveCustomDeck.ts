import type { CustomBuildReference } from "#shared/customCards/CustomBuildReference";
import type { CustomDeckContents, CustomDeckEntry, ResolvedCustomDeck } from "#shared/customCards/CustomDeckContracts";
import { formatCustomCardId } from "#shared/customCards/formatCustomCardId";
import { parseCustomDeckEntry } from "#shared/customCards/parseCustomDeckEntry";

type Params = {
  deck: Pick<CustomDeckContents, "mainDeck" | "eggDeck">;
  customBuild: CustomBuildReference;
  cardNumbers: ReadonlySet<number>;
};

export function resolveCustomDeck({ deck, customBuild, cardNumbers }: Params): ResolvedCustomDeck {
  const missing = new Set<number>();
  const resolveEntry = (entry: CustomDeckEntry): string[] => {
    const parsed = parseCustomDeckEntry(entry);
    if (parsed === undefined || !("cardNumber" in parsed)) {
      return [entry];
    }
    if (!cardNumbers.has(parsed.cardNumber)) {
      missing.add(parsed.cardNumber);
      return [];
    }
    return [formatCustomCardId({ ...customBuild, cardNumber: parsed.cardNumber })];
  };
  return {
    mainDeck: deck.mainDeck.flatMap(resolveEntry),
    eggDeck: deck.eggDeck.flatMap(resolveEntry),
    missingCardNumbers: [...missing].sort((left, right) => left - right),
  };
}
