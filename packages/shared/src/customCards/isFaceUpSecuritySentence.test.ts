import { expect, it } from "vitest";
import { isFaceUpSecuritySentence } from "#shared/customCards/isFaceUpSecuritySentence";

it.each([
  ["[Security] [All Turns] All of your Digimon get +1000 DP.", true],
  ["[Security][End of Opponent’s Turn] Play this card without paying the cost.", true],
  ["[Security] Play this card without paying the cost.", false],
  ["[Security] [Sea Beast] trait Digimon get +1000 DP.", false],
  ["[All Turns] All of your Digimon get +1000 DP.", false],
])("tells whether %s works from a face-up security card", (text, isFaceUp) => {
  expect(isFaceUpSecuritySentence(text)).toBe(isFaceUp);
});
