import { describe, expect, it } from "vitest";
import { cardEffectClauseForTiming, noticeEffectClause, playerFacingEffectClause } from "./effectText";

it.each([
  "[Pending] At the end of the turn, delete that Digimon.",
  "[Pending] At the next end of your opponent's turn, delete that Digimon.",
  "[Pending] At the end of the turn, return this Digimon to the hand.",
  "[Pending] At turn end, delete the Digimon this effect played.",
  "[Granted] [Your Turn] When this Digimon is blocked, gain +3 memory.",
])("preserves an external consequence over the recipient's optional clause: %s", (description) => {
  const input = { cardId: "AD1-024", timing: "AllTurns", description };
  const expected = description.replace(/^\[(?:Pending|Granted)\]\s*/, "");
  expect(playerFacingEffectClause(input)).toBe(expected);
  expect(noticeEffectClause(input)).toBe(expected);
});

it.each(["AD1-024", "AD1-011"])("preserves pending processing on %s without borrowing its printed effect", (cardId) => {
  const clause = "At the next end of your opponent’s turn, return it to the hand.";
  const input = {
    cardId,
    timing: "StartOfYourMainPhase",
    description: `[Pending] ${clause}`,
  };
  expect(playerFacingEffectClause(input)).toBe(clause);
  expect(noticeEffectClause(input)).toBe(clause);
});

describe("printed clause lookup", () => {
  it("stops a clause at a timing printed with a typographic apostrophe (BT13-103 [End of Opponent’s Turn])", () => {
    expect(cardEffectClauseForTiming("BT13-103", "YourTurn")).toBe(
      "[Your Turn] When a card with [Belphemon] in its name would be played, by deleting 1 of your Digimon with [Gizmon] in its name, reduce the play cost by the play cost of the deleted Digimon.",
    );
    expect(cardEffectClauseForTiming("BT13-103", "EndOfOpponentsTurn")).toMatch(
      /^\[End of Opponent’s Turn\]\[Once Per Turn\] ＜Draw 1＞/,
    );
  });
});

it("feedback #51: donor provenance still validates against printed text and ordinary GX text remains unchanged", () => {
  const gx = cardEffectClauseForTiming("BT10-112", "WhenDigivolving");
  expect(playerFacingEffectClause({ cardId: "BT10-112", timing: "WhenDigivolving", description: undefined })).toBe(gx);
  const donor = cardEffectClauseForTiming("EX13-061", "WhenDigivolving");
  expect(
    playerFacingEffectClause({
      cardId: "EX13-061",
      timing: "WhenDigivolving",
      description: "Unprinted invented effect",
      effectTextPart: "Unprinted invented part",
    }),
  ).toBe(donor);
});

it.each(["WhenDigivolving", "WhenAttacking"])("shows Mastemon free play as a separate sentence for %s", (timing) => {
  const part =
    "You may play 1 purple or yellow Digimon card with 6000 DP or less from your hand or trash without paying the cost.";
  expect(playerFacingEffectClause({ cardId: "P-187", timing, description: undefined, effectTextPart: part })).toBe(
    part,
  );
  expect(
    playerFacingEffectClause({
      cardId: "P-187",
      timing,
      description: undefined,
      effectTextPart: part.replace("6000", "7000"),
    }),
  ).not.toContain("7000");
});

const barbamonDeletion =
  "[All Turns] [Once Per Turn] When your opponent's hand is trashed from, you may delete all of their lowest level Digimon.";

it.each([
  undefined,
  barbamonDeletion,
  `${barbamonDeletion}\n＜Assembly -5＞ 3 [Greed] trait cards w/different levels.`,
])("omits the trailing Assembly requirement from Barbamon's modal and notice: %s", (description) => {
  const input = { cardId: "EX14-054", timing: "AllTurns", description };
  expect(playerFacingEffectClause(input)).toBe(barbamonDeletion);
  expect(noticeEffectClause(input)).toBe(barbamonDeletion);
  expect(cardEffectClauseForTiming("EX14-054", "AllTurns")).toContain("＜Assembly -5＞");
});

it("keeps Barbamon's emphasized deletion passage without appending its Assembly requirement", () => {
  const effectTextPart = "When your opponent's hand is trashed from, you may delete all of their lowest level Digimon.";
  const input = { cardId: "EX14-054", timing: "AllTurns", description: undefined, effectTextPart };
  expect(playerFacingEffectClause(input)).toBe(effectTextPart);
  expect(noticeEffectClause(input)).toBe(effectTextPart);
});

it("shows a linked card's protection clause, not its main [All Turns] clause, when the prompt sends only the cost (EX10-030)", () => {
  expect(
    playerFacingEffectClause({
      cardId: "EX10-030",
      timing: "AllTurns",
      description: "by trashing 1 of its link cards",
    }),
  ).toBe(
    "[All Turns] [Once Per Turn] When this Digimon would leave the battle area, by trashing 1 of its link cards, it doesn't leave.",
  );
});

it("shows the protection clause, not the first [All Turns] clause, when the prompt sends only the cost (BT24-101)", () => {
  expect(
    playerFacingEffectClause({
      cardId: "BT24-101",
      timing: "AllTurns",
      description: "by trashing your top security card",
    }),
  ).toBe(
    "[All Turns] [Once Per Turn] When any of your [TS] trait Digimon or Tamers would leave the battle area, by trashing your top security card, they don't leave.",
  );
});

it.each([
  [
    "EX2-039",
    "When this card is trashed from your deck, if it wasn't trashed by [EX2-039 Impmon]'s effect, you may trash up to 3 cards from the top of your deck.",
  ],
  [
    "EX2-044",
    "When this card is trashed from your deck, you may play 1 [Impmon] from your trash without paying its memory cost.",
  ],
])("shows only the deck-trash clause of %s, not its sibling bracketed clauses", (cardId, clause) => {
  const input = { cardId, timing: "whenTrashedFromDeck", description: clause };
  expect(playerFacingEffectClause(input)).toBe(clause);
  expect(noticeEffectClause(input)).toBe(clause);
});

const enmamonTrashClause =
  "[Trash] [All Turns] When effects play or digivolve any of your opponent's Digimon, if you don't have [Enmamon], 1 of your [TB] trait Digimon may digivolve into this card without paying the cost.";

it.each([
  undefined,
  enmamonTrashClause,
  `${enmamonTrashClause}\n＜Rush＞ ＜Progress＞ ＜Decode (Lv.6 or lower w/[TB] trait)＞`,
])("omits the keyword line printed under Enmamon's [Trash] clause: %s", (description) => {
  const input = { cardId: "EX14-061", timing: "AllTurns", description };
  expect(playerFacingEffectClause(input)).toBe(enmamonTrashClause);
  expect(noticeEffectClause(input)).toBe(enmamonTrashClause);
});

it("keeps Decode's own text when Decode is the effect resolving", () => {
  const description =
    "＜Decode (Lv.6 or lower w/[TB] trait)＞ When this Digimon would leave the battle area other than by battle, you may play 1 Digimon card.";
  expect(playerFacingEffectClause({ cardId: "EX14-061", timing: "AllTurns", description })).toMatch(/^＜Decode/);
});
