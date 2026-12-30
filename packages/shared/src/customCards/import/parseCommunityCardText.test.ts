import { describe, expect, it } from "vitest";
import type { CustomCardFacts } from "#shared/customCards/CustomCardFacts";
import { parseCommunityCardText } from "#shared/customCards/import/parseCommunityCardText";
import { parseCustomCardFacts } from "#shared/customCards/parseCustomCardFacts";
import { CardColor, CardKind } from "#shared/schema/enums";

const DIGIMON = `(3)🟡 Lexamon 2000
0🟡
Lv. 3 Stnd./Appmon | Life | Dictionary/Tidefolk
([Digivolve] Lv.2 w/ [Tidefolk]/[Appmon] trait: Cost 0)
[On Play] Reveal the top 4 cards of your deck. Return them to the top of the deck.

[Your Turn] This Digimon gets +1000 DP.

Inherited Effect:
[Your Turn][Once per Turn] When you use an Option card, gain 1 memory.

Security Effect:
[Security] Play this card without paying the cost.`;

const DIGIMON_FACTS: CustomCardFacts = {
  name: "Lexamon",
  kind: CardKind.Digimon,
  colors: [CardColor.Yellow],
  playCost: 3,
  dp: 2000,
  level: 3,
  evoCosts: [{ color: CardColor.Yellow, level: 2, memoryCost: 0 }],
  form: "Stnd.",
  secondForm: "Appmon",
  attributes: ["Life"],
  types: ["Dictionary", "Tidefolk"],
  effectText: `[Digivolve] Lv.2 w/ [Tidefolk]/[Appmon] trait: Cost 0
[On Play] Reveal the top 4 cards of your deck. Return them to the top of the deck.
[Your Turn] This Digimon gets +1000 DP.`,
  inheritedEffectText: "[Your Turn][Once per Turn] When you use an Option card, gain 1 memory.",
  securityEffectText: "[Security] Play this card without paying the cost.",
};

const LINK = `(4)🔵 Tidewamon 3000
2🔵
Lv. 4 Sup./Appmon | Tool | Tidefolk
<Blocker>

([Link] [Tidefolk] trait: Cost 1)
+2000
Link Effect:
[When Linking] 1 of your opponent's Digimon gets -2000 DP for the turn.`;

const DUAL = `(D)🔴⚫ Emberquillmon (Ashen) 14000
4🔴⚫
Lv. 7 Mega | Virus | Composite/Emberkin
([DNA Digivolve] [Quillmon] + [Embermon])
[When Digivolving] Delete 1 of your opponent's Digimon.

(8)🔴⚫ Ashen Quill: <Use Req. ([Emberkin] trait)>
[Main] Delete 1 of your opponent's Tamers.`;

const collapse = (text: string) => text.replaceAll("\n\n", "  ").replaceAll("\n", " ");

function readCard(text: string) {
  const result = parseCommunityCardText(text);
  if (result === undefined) {
    throw new Error("The text is not a card");
  }
  return result;
}

describe("reading a card in the community text format", () => {
  it("reads a Digimon with every section", () => {
    const { facts, unplacedLines } = readCard(DIGIMON);
    expect(facts).toEqual(DIGIMON_FACTS);
    expect(unplacedLines).toEqual([]);
    expect(parseCustomCardFacts(facts).ok).toBe(true);
  });

  it("reads a Digi-Egg without a cost", () => {
    const text = "🟣 Inkblotmon\nLv. 2 In-Training | Lesser/Tidefolk\n\nInherited Effect:\n[When Attacking] <Draw 1>.";
    expect(readCard(text)).toEqual({
      facts: {
        name: "Inkblotmon",
        kind: CardKind.DigiEgg,
        colors: [CardColor.Purple],
        level: 2,
        form: "In-Training",
        types: ["Lesser", "Tidefolk"],
        inheritedEffectText: "[When Attacking] <Draw 1>.",
      },
      unplacedLines: [],
    });
  });

  it("reads a Tamer with plain sentences before its first timing", () => {
    const text = `(4)🟡🟣 Mira Voss
Tidefolk/Harbor Watch

When you have a Lv. 4 Digimon, you may play this card.

[Start of Your Turn] If you have 2 or less memory, set it to 3.

Security Effect:
[Security] Play this card without paying the cost.`;
    expect(readCard(text)).toEqual({
      facts: {
        name: "Mira Voss",
        kind: CardKind.Tamer,
        colors: [CardColor.Yellow, CardColor.Purple],
        playCost: 4,
        types: ["Tidefolk", "Harbor Watch"],
        effectText:
          "When you have a Lv. 4 Digimon, you may play this card.\n[Start of Your Turn] If you have 2 or less memory, set it to 3.",
        securityEffectText: "[Security] Play this card without paying the cost.",
      },
      unplacedLines: [],
    });
  });

  it("reads a card with a Main effect as an Option", () => {
    const { facts, unplacedLines } = readCard(
      "(7)⚪ Harbor Signal\nTidefolk\n\n<Use Req. ([Tidefolk] trait)>\n[Main] <Draw 2>.",
    );
    expect(facts).toEqual({
      name: "Harbor Signal",
      kind: CardKind.Option,
      colors: [CardColor.White],
      playCost: 7,
      types: ["Tidefolk"],
      effectText: "<Use Req. ([Tidefolk] trait)>\n[Main] <Draw 2>.",
    });
    expect(unplacedLines).toEqual([]);
  });

  it("reads the requirement, DP and effect of a Link Digimon", () => {
    const { facts, unplacedLines } = readCard(LINK);
    expect(facts).toMatchObject({
      effectText: "<Blocker>",
      linkDp: 2000,
      linkRequirementText: "[Link] [Tidefolk] trait: Cost 1",
      linkEffectText: "[When Linking] 1 of your opponent's Digimon gets -2000 DP for the turn.",
    });
    expect(unplacedLines).toEqual([]);
    expect(readCard(collapse(LINK)).facts).toEqual(facts);
  });

  it("reports the inherited and security texts that a Link card cannot print", () => {
    const { facts, unplacedLines } = readCard(`${DIGIMON}\n\n([Link] [Tidefolk] trait: Cost 1)\n+2000`);
    expect(facts).toMatchObject({ linkDp: 2000 });
    expect(facts).not.toHaveProperty("inheritedEffectText");
    expect(facts).not.toHaveProperty("securityEffectText");
    expect(unplacedLines).toEqual([DIGIMON_FACTS.inheritedEffectText, DIGIMON_FACTS.securityEffectText]);
  });

  it("reports a link part without a link DP", () => {
    const { facts, unplacedLines } = readCard(LINK.replace("+2000\n", ""));
    expect(facts).not.toHaveProperty("linkRequirementText");
    expect(facts).not.toHaveProperty("linkEffectText");
    expect(unplacedLines).toHaveLength(2);
  });

  it("reads both sides of a Dual Card", () => {
    const { facts, unplacedLines } = readCard(DUAL);
    expect(facts).toMatchObject({
      name: "Emberquillmon (Ashen)",
      kind: CardKind.Digimon,
      playCost: 8,
      dp: 14_000,
      evoCosts: [
        { color: CardColor.Red, level: 6, memoryCost: 4 },
        { color: CardColor.Black, level: 6, memoryCost: 4 },
      ],
      effectText: "[DNA Digivolve] [Quillmon] + [Embermon]\n[When Digivolving] Delete 1 of your opponent's Digimon.",
      optionName: "Ashen Quill",
      optionColors: [CardColor.Red, CardColor.Black],
      optionEffectText: "<Use Req. ([Emberkin] trait)>\n[Main] Delete 1 of your opponent's Tamers.",
    });
    expect(unplacedLines).toEqual([]);
    expect(parseCustomCardFacts(facts).ok).toBe(true);
  });

  it.each([
    ["no Option colors", "(8) Ashen Quill:"],
    ["the Option colors on the next line", "(8) Ashen Quill\n🔴⚫"],
  ])("reads a Dual Card with %s", (_, heading) => {
    const { facts } = readCard(DUAL.replace("(8)🔴⚫ Ashen Quill:", heading));
    expect(facts).toEqual(readCard(DUAL).facts);
  });

  it("reads a Digimon posted on one line", () => {
    const { facts, unplacedLines } = readCard(`${collapse(DIGIMON)}\nI really like this one`);
    expect(facts).toEqual(DIGIMON_FACTS);
    expect(unplacedLines).toEqual(["I really like this one"]);
  });

  it("reads a Dual Card posted on one line", () => {
    const { facts, unplacedLines } = readCard(collapse(DUAL));
    expect(facts).toMatchObject({ name: "Emberquillmon (Ashen)", optionName: "Ashen Quill", playCost: 8 });
    expect(facts.types).toEqual(["Composite", "Emberkin"]);
    expect(unplacedLines).toEqual([]);
  });

  it("reads an Option posted on one line", () => {
    const { facts } = readCard("(3)🟣 Harbor Signal Tidefolk/Harbor Watch  You need a Tamer. [Main] <Draw 2>.");
    expect(facts).toMatchObject({
      name: "Harbor Signal",
      kind: CardKind.Option,
      types: ["Tidefolk", "Harbor Watch"],
      effectText: "You need a Tamer. [Main] <Draw 2>.",
    });
  });

  it("keeps the comments and the date around a card out of the facts", () => {
    const { facts, unplacedLines } = readCard(
      `My first card 🟡 hope you like it\n\n${DIGIMON}\n (edited)\nFriday, December 18, 2026 at 8:17 PM\nWhat do you think?`,
    );
    expect(facts).toEqual(DIGIMON_FACTS);
    expect(unplacedLines).toEqual([
      "My first card 🟡 hope you like it",
      "Friday, December 18, 2026 at 8:17 PM",
      "What do you think?",
    ]);
  });

  it("keeps a closing paragraph without a timing out of the last effect", () => {
    const { facts, unplacedLines } = readCard(`${DIGIMON}\n\nThanks for reading!`);
    expect(facts).toEqual(DIGIMON_FACTS);
    expect(unplacedLines).toEqual(["Thanks for reading!"]);
  });

  it("reports a second card in the same text", () => {
    const { facts, unplacedLines } = readCard(`${DIGIMON}\n\n(5)🔴 Embermon 4000\n2🔴`);
    expect(facts).toEqual(DIGIMON_FACTS);
    expect(unplacedLines).toEqual(["(5)🔴 Embermon 4000", "2🔴"]);
  });

  it("reports values outside the card limits", () => {
    const longType = "Tidefolk of the Far Northern Harbor";
    const { facts, unplacedLines } = readCard(
      `(25)🟡 Lexamon 2500\n30🟡\nLv. 9 Mega | Life | Dictionary/${longType}\n[On Play] ${"a".repeat(1000)}`,
    );
    expect(facts).toEqual({
      name: "Lexamon",
      kind: CardKind.Digimon,
      colors: [CardColor.Yellow],
      form: "Mega",
      attributes: ["Life"],
      types: ["Dictionary"],
    });
    expect(unplacedLines).toEqual(
      expect.arrayContaining(["(25)", "2500", "30🟡", "Lv. 9", longType, `[On Play] ${"a".repeat(1000)}`]),
    );
  });

  it("reads color names that a chat app copies in place of the emoji", () => {
    expect(readCard(DIGIMON.replaceAll("🟡", ":yellow_circle:")).facts).toEqual(DIGIMON_FACTS);
  });

  it.each([
    ["nothing", ""],
    ["a chat message", "🔴 Has anyone tried this deck? (3) is a lot."],
    ["text longer than a card can be", `${DIGIMON}${" ".repeat(8000)}`],
    [
      "the second community format",
      "Lv.6 - Tidelordmon\n[Mega|Vaccine|Tidefolk] [Gre.]/[Blk.]\nPlay Cost: 12 | [[Digiv.] Lv.5 [Gre.]. Cost: 4]\n12000 DP",
    ],
  ])("refuses %s", (_, text) => {
    expect(parseCommunityCardText(text)).toBeUndefined();
  });
});
