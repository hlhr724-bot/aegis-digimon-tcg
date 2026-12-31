import type { LeafRole } from "#api/customCards/suggestion/LeafRole";

const wordsAroundSlot = /^(.*)\|(#|\[\*\])\|(.*)$/;
const choiceAfter = /^of the effects/;
const amountAfter = /^(?:>|memory|\(|to this card's)/;
const amountBefore = /(?:[+-]|\bby|\bcost is|\bdraw)$/;
const hostAfter = /^(?:player|card category|digi-egg|digimon with digixros|digimon's digivolution cards)/;
const hostBefore =
  /(?:\bunder|\bas|\bthis (?:digimon|card) or|\bas (?:the|its) (?:bottom |top )?digivolution card of|\byou trash a digivolution card of)$/;
const activatedBefore = /\bactivate$/;
const ownEffectsAfter = /^of (?:this|that|its)/;
const stackedCardAfter =
  /^(?:other |bottom |stacked )?(?:digivolution cards?|cards? (?:under|in this digimon's)|option cards? from)/;

export function getSlotRole(contexts: readonly string[]): LeafRole {
  const [, before = "", token, after = ""] = wordsAroundSlot.exec(contexts[0] ?? "") ?? [];
  if (token !== "#") {
    return "name";
  }
  if (choiceAfter.test(after)) {
    return "choice";
  }
  if (amountAfter.test(after) || amountBefore.test(before)) {
    return "amount";
  }
  if (
    hostAfter.test(after) ||
    hostBefore.test(before) ||
    (activatedBefore.test(before) && ownEffectsAfter.test(after))
  ) {
    return "host";
  }
  return stackedCardAfter.test(after) ? "stackedCards" : "count";
}
