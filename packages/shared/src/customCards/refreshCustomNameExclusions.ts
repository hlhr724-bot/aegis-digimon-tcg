import { cardList } from "#shared/cards/data/index";
import { normalizeSubstringName } from "#shared/cards/normalizeSubstringName";
import { customCardDefinitions } from "#shared/customCards/customCardDefinitions";
import { customNameExclusions } from "#shared/customCards/customNameExclusions";
import { readNameExclusions } from "#shared/customCards/readNameExclusions";

let officialNames: ReadonlySet<string> | undefined;

export function refreshCustomNameExclusions(): void {
  customNameExclusions.clear();
  const definitions = [...customCardDefinitions.values()];
  for (const { nameEn, effectText = "" } of definitions) {
    const excluded = readNameExclusions(effectText).map(normalizeSubstringName);
    if (excluded.length === 0) {
      continue;
    }
    const name = normalizeSubstringName(nameEn);
    officialNames ??= new Set(cardList.map((card) => normalizeSubstringName(card.nameEn)));
    const isShared = definitions.some(
      (other) =>
        normalizeSubstringName(other.nameEn) === name &&
        readNameExclusions(other.effectText ?? "")
          .map(normalizeSubstringName)
          .join() !== excluded.join(),
    );
    if (!isShared && !officialNames.has(name)) {
      customNameExclusions.set(name, excluded);
    }
  }
}
