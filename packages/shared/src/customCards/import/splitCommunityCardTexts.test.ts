import { describe, expect, it } from "vitest";
import { customCardLimits } from "#shared/customCards/customCardLimits";
import { parseCommunityCardText } from "#shared/customCards/import/parseCommunityCardText";
import { splitCommunityCardTexts } from "#shared/customCards/import/splitCommunityCardTexts";

const DIGIMON = `(3)🟡 Lexamon 2000
0🟡
Lv. 3 Stnd./Appmon | Life | Dictionary/Tidefolk

[On Play] <Draw 1>.

[Your Turn] This Digimon gets +1000 DP.

Inherited Effect:
[Your Turn] Gain 1 memory.

Security Effect:
[Security] Play this card without paying the cost.`;
const EGG = "🟣 Inkblotmon\nLv. 2 In-Training | Lesser/Tidefolk\n\nInherited Effect:\n[When Attacking] <Draw 1>.";
const OPTION = "(7)⚪ Harbor Signal\nTidefolk\n\n[Main] <Draw 2>.\n\nSecurity Effect:\n[Security] <Draw 1>.";
const TAMER = "(4)🟡🟣 Mira Voss\nTidefolk/Harbor Watch\n\n[Your Turn] Gain 1 memory.";
const LINK = `(4)🔵 Tidewamon 3000
2🔵
Lv. 4 Sup./Appmon | Tool | Tidefolk
<Blocker>

([Link] [Tidefolk] trait: Cost 1)
+2000
Link Effect:
[When Linking] <Draw 1>.`;
const DUAL_FRONT = `(D)🔴⚫ Emberquillmon 14000
4🔴⚫
Lv. 7 Mega | Virus | Composite/Emberkin
[When Digivolving] Delete 1 of your opponent's Digimon.`;
const DUAL = `${DUAL_FRONT}\n\n(8)🔴⚫ Ashen Quill: <Use Req. ([Emberkin] trait)>\n[Main] Delete 1 of your opponent's Tamers.`;
const DUAL_WITH_PLAIN_OPTION = `${DUAL_FRONT}\n\n(8) Ashen Quill\n🔴⚫\n[Main] Delete 1 Lv. 4 or lower Digimon.`;

describe("splitting a text with several community cards", () => {
  it("keeps every kind of card whole, with the blank lines inside it", () => {
    const cardTexts = [DIGIMON, EGG, EGG, OPTION, TAMER, LINK, DUAL, DIGIMON];
    expect(splitCommunityCardTexts(cardTexts.join("\n\n"))).toEqual({ cardTexts, unreadTexts: [] });
    expect(splitCommunityCardTexts(cardTexts.join("\r\n"))?.cardTexts).toEqual(cardTexts);
    expect(cardTexts.map((text) => parseCommunityCardText(text)?.unplacedLines)).toEqual(cardTexts.map(() => []));
  });

  it.each([
    ["an Option", OPTION],
    ["a Tamer", TAMER],
    ["a Digimon", DIGIMON],
    ["another Dual Card", DUAL],
  ])("ends a Dual Card before %s", (_, next) => {
    for (const dual of [DUAL, DUAL_WITH_PLAIN_OPTION]) {
      expect(splitCommunityCardTexts(`${dual}\n\n${next}`)?.cardTexts).toEqual([dual, next]);
    }
  });

  it("starts a new card after a Dual Card that has no Option side", () => {
    expect(splitCommunityCardTexts(`${DUAL_FRONT}\n\n${DIGIMON}`)?.cardTexts).toEqual([DUAL_FRONT, DIGIMON]);
  });

  it("reads numbered headers and cards posted on one line", () => {
    const line = "(3)🟣 Harbor Signal Tidefolk/Harbor Watch  [Main] <Draw 2>.";
    expect(splitCommunityCardTexts(`1. ${line}\n2) ${line}`)?.cardTexts).toEqual([`1. ${line}`, `2) ${line}`]);
  });

  it("does not start a card at a color that only marks a digivolution cost", () => {
    const text = DIGIMON.replace("0🟡", "🟡 Lv. 2: Cost 0");
    expect(splitCommunityCardTexts(text)?.cardTexts).toEqual([text]);
  });

  it("reports the text before the first card and keeps later comments with the card above them", () => {
    expect(splitCommunityCardTexts(`My set 🟡\nHave fun!\n\n${EGG}\n\nThe next one is new\n${TAMER}`)).toEqual({
      cardTexts: [`${EGG}\n\nThe next one is new`, TAMER],
      unreadTexts: ["My set 🟡\nHave fun!"],
    });
  });

  it.each([
    ["nothing", "", []],
    ["text without a card", "Lv.6 - Tidelordmon\nPlay Cost: 12", ["Lv.6 - Tidelordmon\nPlay Cost: 12"]],
  ])("finds no card in %s", (_, text, unreadTexts) => {
    expect(splitCommunityCardTexts(text)).toEqual({ cardTexts: [], unreadTexts });
  });

  it("reports a card text over the limit of one card and still reads the others", () => {
    const longText = `${TAMER}${"x".repeat(customCardLimits.pastedCardTextMaxLength)}`;
    expect(splitCommunityCardTexts(`${DIGIMON}\n\n${longText}\n\n${OPTION}`)).toEqual({
      cardTexts: [DIGIMON, OPTION],
      unreadTexts: [longText],
    });
  });

  it("refuses a text over the total limit", () => {
    const { pastedCardsTextMaxLength } = customCardLimits;
    expect(splitCommunityCardTexts(" ".repeat(pastedCardsTextMaxLength))).toBeDefined();
    expect(splitCommunityCardTexts(" ".repeat(pastedCardsTextMaxLength + 1))).toBeUndefined();
  });
});
