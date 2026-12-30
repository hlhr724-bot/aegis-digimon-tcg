import { customCardLimits } from "#shared/customCards/customCardLimits";

const copyLimit =
  /^(?:(?:\[rule\]|\(rule\))\s*)?you can include up to (\d+) (?:copies of )?cards with this card's card number in your deck\.?$/i;

export function hasPrintedCopyLimit(text: string | undefined): boolean {
  return (
    text?.split(/\r?\n/).some((line) => {
      const limit = copyLimit.exec(line.trim().normalize("NFKC").replaceAll("’", "'").replace(/\s+/g, " "))?.[1];
      return limit === String(customCardLimits.copiesPerDeckRaised);
    }) ?? false
  );
}
