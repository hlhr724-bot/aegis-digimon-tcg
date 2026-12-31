import { describe, expect, it } from "vitest";
import { requireCardDefinition } from "@aegis/shared/cards/registry";
import { compiledEffects, digivolutionRequirementsFor } from "@aegis/shared/effects/data";
import { alignOfficialCard } from "#api/customCards/suggestion/alignOfficialCard";

function listPairs(cardId: string) {
  return alignOfficialCard({
    definition: requireCardDefinition(cardId),
    effects: compiledEffects[cardId]?.effects ?? [],
    digivolutionRequirement: digivolutionRequirementsFor(cardId),
  }).map(({ section, text, piece }) => ({
    section,
    text: text.slice(0, 24),
    triggers: piece.effects.map(({ trigger }) => trigger),
    costs: (piece.digivolutionRequirement ?? []).map(({ cost }) => cost),
  }));
}

describe("aligning an official card with its effects", () => {
  it("pairs a single inherited clause", () => {
    expect(listPairs("BT1-006")).toEqual([
      { section: "inherited", text: "[When Attacking] If you ", triggers: ["WhenAttacking"], costs: [] },
    ]);
  });

  it("pairs one clause with one effect for each of its timing labels", () => {
    expect(listPairs("BT18-025")).toEqual([
      { section: "effect", text: "＜Jamming＞", triggers: ["Static"], costs: [] },
      { section: "effect", text: "[On Play] [When Digivolv", triggers: ["OnPlay", "WhenDigivolving"], costs: [] },
      { section: "effect", text: "[Rule] Trait: Has the [I", triggers: ["Rule"], costs: [] },
      { section: "inherited", text: "＜Jamming＞.", triggers: ["Static"], costs: [] },
    ]);
  });

  it("pairs untimed text, repeated timings and security text by position", () => {
    expect(listPairs("LM-059")).toEqual([
      { section: "effect", text: "While you don't have [He", triggers: ["Static"], costs: [] },
      { section: "option", text: "While you don't have [He", triggers: ["Static"], costs: [] },
      { section: "effect", text: "[Main] Reveal the top 2 ", triggers: ["Main"], costs: [] },
      { section: "effect", text: "[Main] ＜Delay＞\n・1 of you", triggers: ["Main"], costs: [] },
      { section: "security", text: "[Security] Reveal the to", triggers: ["Security"], costs: [] },
    ]);
  });

  it("pairs digivolution lines only when the card has one cost for each line", () => {
    expect(listPairs("AD1-024").filter(({ costs }) => costs.length > 0)).toEqual([
      { section: "effect", text: "[Digivolve] [Imperialdra", triggers: [], costs: [1] },
      { section: "effect", text: "[Digivolve] Lv.5 w/[Hero", triggers: [], costs: [5] },
    ]);
    expect(listPairs("BT18-025").filter(({ costs }) => costs.length > 0)).toEqual([]);
  });

  it("pairs no effect when the card has an effect its text does not explain", () => {
    expect(listPairs("BT16-036").flatMap(({ triggers }) => triggers)).toEqual([]);
  });

  it("pairs a sentence without a timing label next to labelled sentences", () => {
    expect(listPairs("EX2-074")).toEqual([
      { section: "effect", text: "When this card is trashe", triggers: ["AllTurns"], costs: [] },
      { section: "effect", text: "[When Digivolving] Delet", triggers: ["WhenDigivolving"], costs: [] },
      { section: "effect", text: "[Your Turn] For every 10", triggers: ["YourTurn"], costs: [] },
    ]);
  });

  it("drops only the sentence that owns an effect it cannot pair", () => {
    expect(listPairs("BT10-084")).toEqual([
      { section: "effect", text: "[On Play] You may play 2", triggers: ["OnPlay"], costs: [] },
    ]);
  });

  it("keeps the two sides of a Dual Card apart", () => {
    const pairs = listPairs("BT27-032");
    expect(pairs.filter(({ section }) => section === "option")).toEqual([
      { section: "option", text: "Use Req. ＜[DATA SQUAD] t", triggers: ["Static"], costs: [] },
      { section: "option", text: "[Main] Return 1 of your ", triggers: ["Main"], costs: [] },
      { section: "option", text: "＜Arts Digivolve＞", triggers: [], costs: [] },
    ]);
    expect(pairs.filter(({ section }) => section === "effect").flatMap(({ triggers }) => triggers)).toEqual([
      "Static",
      "Static",
      "Static",
      "WhenDigivolving",
      "AllTurns",
    ]);
  });

  it("pairs the link effect of a Link card apart from its own effects", () => {
    expect(listPairs("BT21-018").filter(({ section }) => section === "link")).toEqual([
      { section: "link", text: "[When Linking] This Digi", triggers: ["WhenLinking"], costs: [] },
    ]);
    expect(listPairs("BT21-009").filter(({ section }) => section === "link")).toEqual([
      { section: "link", text: "＜Raid＞.", triggers: ["Static"], costs: [] },
    ]);
  });

  it("offers the Main text of an Option card to the Option side, unless the card stays in play", () => {
    expect(listPairs("ST1-16").map(({ section, triggers }) => [section, triggers])).toEqual([
      ["effect", ["Main"]],
      ["option", ["Main"]],
      ["security", ["Security"]],
    ]);
    const staysInPlay = listPairs("LM-059").filter(({ section }) => section === "option");
    expect(staysInPlay.flatMap(({ triggers }) => triggers)).toEqual(["Static"]);
  });

  it("pairs no clause when a timing has more clauses than effects", () => {
    const [effect] = compiledEffects["BT1-006"]?.effects ?? [];
    const definition = { inheritedEffectText: "[When Attacking] Gain 1 memory.\n[When Attacking] ＜Draw 1＞." };
    expect(alignOfficialCard({ definition, effects: effect ? [effect] : [] })).toEqual([]);
  });
});
