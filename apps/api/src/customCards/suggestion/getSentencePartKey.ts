import type { SentencePart } from "#api/customCards/suggestion/SentencePart";

type Params = { part: SentencePart; template: string };

const sameWordings: readonly (readonly [RegExp, string])[] = [
  [/>\./g, ">"],
  [/ ?(\{[^{}]*\}) ?/g, " $1 "],
  [/\ban \{/g, "a {"],
  [/\b(?:in|from) (?:your|the) (hand|trash)\b/g, "from $1"],
  [/\bto (?:your|the) hand\b/g, "to hand"],
  [/\bwithout paying (?:the|its|their) (?:(?:memory|play|digivolution) )?costs?\b/g, "without paying the cost"],
  [/\bwith the (?:memory|play|digivolution) cost reduced\b/g, "with the cost reduced"],
  [/\bcard with an? use cost of\b/g, "card with a cost of"],
  [/\btrigger ?</g, "<"],
  [/ in play\b/g, ""],
  [
    /\b(?:return|place) the (?:rest|remaining cards) (?:to|at) the (bottom|top) of (?:(?:your|the) )?deck(?: in any order)?/g,
    "return the rest to the $1 of the deck",
  ],
  [/^[ ,]+|[ .]+$/g, ""],
];

export function getSentencePartKey({ part, template }: Params): string {
  return `${part}:${sameWordings.reduce((wording, [other, same]) => wording.replace(other, same), template)}`;
}
