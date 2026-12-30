import { allCards } from "@aegis/shared/cards/registry";

type OfficialTraits = { forms: string[]; attributes: string[]; types: string[] };

let officialTraits: OfficialTraits | undefined;

function listDistinct(traits: readonly string[]): string[] {
  return [...new Set(traits)].sort((first, second) => first.localeCompare(second));
}

export function listOfficialTraits(): OfficialTraits {
  if (officialTraits === undefined) {
    const cards = allCards().filter(({ custom }) => custom === undefined);
    officialTraits = {
      forms: listDistinct(cards.flatMap(({ forms }) => forms ?? [])),
      attributes: listDistinct(cards.flatMap(({ attributes }) => attributes ?? [])),
      types: listDistinct(cards.flatMap(({ types }) => types ?? [])),
    };
  }
  return officialTraits;
}
