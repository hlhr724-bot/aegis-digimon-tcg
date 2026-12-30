import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { describe, expect, it } from "vitest";
import { findEffectCompletions } from "@/customCards/editor/details/findEffectCompletions";

function complete(text: string) {
  return findEffectCompletions({ section: CustomTextSection.EFFECT.value, text, start: text.length, end: text.length });
}

describe("effect suggestions", () => {
  it("limits suggestions to the requested marker and card section", () => {
    const keywords = complete("<")!.options;
    expect(keywords).toContain("＜Draw 1＞");
    expect(keywords.every((marker) => marker.startsWith("＜"))).toBe(true);
    expect(complete("[When Moving] <")?.options[0]).toBe("＜Draw 1＞");
    expect(complete("[moving")?.options).toEqual(["[When Moving]"]);
    expect(complete("［when m")?.options).toEqual(["[When Moving]"]);
    for (const [section, timing] of [
      [CustomTextSection.SECURITY.value, "[Security]"],
      [CustomTextSection.OPTION.value, "[Main]"],
    ] as const) {
      expect(findEffectCompletions({ section, text: "[", start: 1, end: 1 })?.options).toEqual([timing]);
    }
    expect(
      findEffectCompletions({ section: CustomTextSection.SECURITY.value, text: "[Security] add", start: 14, end: 14 })
        ?.options,
    ).toContain("Add this card to the hand.");
    expect(complete("[On Play] add")).toBeUndefined();
  });
  it("uses the longest matching words at the caret and preserves typed quantities", () => {
    expect(complete("when m")).toEqual({ start: 0, end: 6, options: ["[When Moving]"] });
    expect(complete("[When Moving] dra")).toEqual({ start: 14, end: 17, options: ["＜Draw 1＞"] });
    expect(complete("[When Moving] ＜Draw ２")?.options).toEqual(["＜Draw 2＞"]);
    expect(complete("[On Play] gain")?.options).toEqual(["Gain 1 memory."]);
    expect(complete("[Main] You may dra")?.options).toEqual(["You may draw 1 card."]);
    expect(complete("delete 1 of your opponent’s")?.options).toEqual(["Delete 1 of your opponent's Digimon."]);
    expect(complete("<de digi")?.options).toEqual(["＜De-Digivolve 1＞"]);
  });
  it("leaves free text, complete markers and selections alone unless the author asks to browse", () => {
    expect(complete("[When Moving] ＜Draw 1＞")).toBeUndefined();
    expect(complete("[On Play] <Unknown")).toBeUndefined();
    expect(complete("a")).toBeUndefined();
    const params = { section: CustomTextSection.INHERITED.value, text: "old text", start: 0, end: 3 };
    expect(findEffectCompletions(params)).toBeUndefined();
    expect(findEffectCompletions({ ...params, browse: true })).toMatchObject({
      start: 0,
      end: 3,
      options: expect.arrayContaining(["[When Attacking]", "＜Draw 1＞"]),
    });
  });
});
