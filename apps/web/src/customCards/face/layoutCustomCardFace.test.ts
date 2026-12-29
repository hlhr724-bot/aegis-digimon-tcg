import { CustomCardArtMode } from "@aegis/shared/customCards/CustomCardArtMode";
import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { CardColor, CardKind } from "@aegis/shared/schema/enums";
import { describe, expect, it } from "vitest";
import { COLORS } from "@/design/theme";
import type { FaceTextCommand } from "@/customCards/face/CustomCardFaceCommand";
import { CustomCardFaceCommandKind } from "@/customCards/face/CustomCardFaceCommandKind";
import { CustomCardTextBlock } from "@/customCards/face/CustomCardTextBlock";
import { layoutCustomCardFace } from "@/customCards/face/layoutCustomCardFace";
import type { MeasureText } from "@/customCards/face/MeasureText";

const measureText: MeasureText = ({ text, font }) => {
  const size = Number(/([\d.]+)px/.exec(font)?.[1]);
  return Array.from(text).length * size * 0.55;
};

const digimon: CustomCardFacts = {
  name: "Fathomon",
  kind: CardKind.Digimon,
  colors: [CardColor.Blue],
  level: 5,
  playCost: 7,
  dp: 7000,
  evoCosts: [{ color: CardColor.Blue, level: 4, memoryCost: 3 }],
  form: "Ultimate",
  attributes: ["Vaccine"],
  types: ["Aquabeast", "Relay"],
  effectText: "[On Play] ＜Draw 1＞. (Draw 1 card from your deck.) Place 1 card with the [Relay] trait in the trash.",
  inheritedEffectText: "[Your Turn] [Once Per Turn] This Digimon gets +2000 DP.",
};

function layout(facts: Partial<CustomCardFacts> = {}, artMode: CustomCardArtMode = CustomCardArtMode.FRAMED.value) {
  const result = layoutCustomCardFace({
    facts: { ...digimon, ...facts },
    setName: "Tidebreak Relay",
    setCode: "TBR",
    cardNumber: 6,
    artMode,
    measureText,
  });
  const texts = result.commands.filter(
    (command): command is FaceTextCommand => command.kind === CustomCardFaceCommandKind.TEXT.value,
  );
  return { ...result, texts, printed: texts.map((command) => command.text) };
}

function getFills(commands: ReturnType<typeof layout>["commands"]): string {
  return JSON.stringify(commands.map((command) => ("fill" in command ? command.fill : null)));
}

const longText = (length: number) => "Trash the top card of the deck. ".repeat(40).slice(0, length).trim();

describe("card face fields", () => {
  it("prints every Digimon field and the display id", () => {
    const { printed, overflows } = layout({ rarity: "SR" });
    expect(printed).toEqual(
      expect.arrayContaining(["7", "7000", "DP", "Lv.", "5", "Lv.4", "3", "Fathomon", "Ultimate", "INHERITED EFFECT"]),
    );
    expect(printed).toContain("TBR-006 SR");
    expect(overflows).toEqual([]);
  });

  it.each([
    [CardKind.DigiEgg, "DIGI-EGG", ["5", "Ultimate"], ["7", "7000", "DP", "Lv.4"]],
    [CardKind.Tamer, "TAMER", ["7"], ["7000", "DP", "Lv.", "Lv.4", "Ultimate", "Vaccine"]],
    [CardKind.Option, "OPTION", ["7"], ["7000", "DP", "Lv.", "Lv.4", "Ultimate", "Vaccine"]],
  ])("prints only the fields that a %s has", (kind, label, present, absent) => {
    const { printed } = layout({ kind });
    expect(printed).toEqual(expect.arrayContaining([label, ...present]));
    for (const text of absent) {
      expect(printed).not.toContain(text);
    }
  });

  it("leaves out facts that the author did not fill in yet", () => {
    const { printed, overflows } = layout({
      name: "",
      colors: [],
      level: undefined,
      playCost: undefined,
      dp: undefined,
      evoCosts: [],
      form: undefined,
      attributes: [],
      types: [],
      effectText: undefined,
      inheritedEffectText: undefined,
    });
    expect(printed).toEqual(["Lv.", "-", "TBR-006", "CUSTOM"]);
    expect(overflows).toEqual([]);
  });

  it("prints the security effect with its own label", () => {
    const { printed } = layout({ kind: CardKind.Option, securityEffectText: "[Security] Draw 1 card." });
    expect(printed).toEqual(expect.arrayContaining(["SECURITY EFFECT", "Security"]));
  });

  it("prints each level once and keeps the colors of every cost without a template", () => {
    const { printed, texts } = layout({
      evoCosts: [
        { color: CardColor.Blue, level: 4, memoryCost: 3 },
        { color: CardColor.Yellow, level: 4, memoryCost: 3 },
        { color: CardColor.Red, level: 4, memoryCost: 0 },
      ],
    });
    expect(printed.filter((text) => text === "Lv.4")).toHaveLength(1);
    const costs = texts.filter(({ text }) => text === "3" || text === "0");
    expect(costs.map(({ text }) => text)).toEqual(["3", "0"]);
    expect(costs[0]!.y).toEqual(costs[1]!.y);
    expect(costs[0]!.x).toBeLessThan(costs[1]!.x);
  });
});

describe("card face colors", () => {
  it("adds the second color of a two-color card", () => {
    const oneColor = layout();
    const twoColors = layout({ colors: [CardColor.Blue, CardColor.Yellow] });
    expect(getFills(oneColor.commands)).not.toContain(COLORS.Yellow.base);
    expect(getFills(twoColors.commands)).toContain(COLORS.Blue.base);
    expect(getFills(twoColors.commands)).toContain(COLORS.Yellow.base);
  });
});

describe("card face text fit", () => {
  it("draws timings and keywords without brackets and keeps trait names in the sentence", () => {
    const { printed } = layout();
    expect(printed).toEqual(expect.arrayContaining(["On Play", "Draw 1", "Your Turn", "Once Per Turn"]));
    expect(printed.join(" ")).toContain("[Relay]");
  });

  it("keeps every word and shrinks the font when the text grows", () => {
    const text = longText(600);
    const short = layout({ effectText: "Draw the top card." });
    const long = layout({ effectText: text, inheritedEffectText: undefined });
    const longLines = long.texts.filter((command) => text.includes(command.text) && command.font.weight === 520);
    expect(longLines.map((command) => command.text).join(" ")).toBe(text);
    expect(longLines[0]?.font.size).toBeLessThan(
      short.texts.find((command) => command.text === "Draw the top card.")?.font.size ?? 0,
    );
    expect(long.overflows).toEqual([]);
    for (const command of longLines) {
      const width = measureText({ text: command.text, font: `${command.font.size}px` });
      expect(command.x + width).toBeLessThanOrEqual(customCardLimits.faceWidth - 16);
    }
  });

  it("cuts only the blocks that do not fit and reports them", () => {
    const { overflows, printed, texts } = layout({
      effectText: longText(1000),
      inheritedEffectText: longText(1000),
      securityEffectText: "Draw 1 card.",
    });
    expect(overflows).toEqual([CustomCardTextBlock.EFFECT.value, CustomCardTextBlock.INHERITED_EFFECT.value]);
    expect(printed.filter((text) => text.endsWith("…"))).toHaveLength(2);
    expect(printed).toContain("Draw 1 card.");
    expect(Math.max(...texts.map((command) => command.y))).toBeLessThan(customCardLimits.faceHeight - 16);
  });

  it("breaks a word that is wider than the card", () => {
    const word = "x".repeat(200);
    const { printed } = layout({ effectText: word });
    expect(printed.filter((text) => /^x+$/.test(text)).join("")).toBe(word);
  });

  it("reports a name and traits that do not fit", () => {
    const { overflows } = layout({ name: "W".repeat(120), types: Array(8).fill("Ancient Dragonkin Warrior") });
    expect(overflows).toEqual([CustomCardTextBlock.NAME.value, CustomCardTextBlock.TRAITS.value]);
  });
});

describe("card face mark", () => {
  it.each(Object.values(CustomCardArtMode))("stays between 21% and 52% of the width in $value mode", ({ value }) => {
    const { texts } = layout({}, value);
    const letters = texts.filter((command) => command.isSideways);
    expect(letters.map((letter) => letter.text).join("")).toBe("CUSTOM");
    for (const letter of letters) {
      const half = measureText({ text: letter.text, font: `${letter.font.size}px` }) / 2;
      expect(letter.y - half).toBeGreaterThan(customCardLimits.faceWidth * 0.21);
      expect(letter.y + half).toBeLessThan(customCardLimits.faceWidth * 0.52);
      expect(letter.x).toBeGreaterThan(customCardLimits.faceWidth * (1 - 0.068));
    }
  });

  it.each(Object.values(CustomCardArtMode))(
    "replaces the side label and omits its glyph in $value mode",
    ({ value }) => {
      const creatorName = "Maré Azul · 海";
      const { commands, printed } = layout({ creatorName }, value);
      expect(printed).not.toContain("CUSTOM");
      expect(commands.slice(-3)).toMatchObject([
        { kind: "path", fill: "rgba(248, 251, 255, 0.45)" },
        { kind: "path", fill: "#07152b" },
        { kind: "text", text: creatorName, isSideways: true, align: "center" },
      ]);
    },
  );

  it("adds only the mark and the display id to a finished card image", () => {
    const { printed, commands, overflows } = layout({ effectText: longText(1000) }, CustomCardArtMode.FULL.value);
    expect(printed).toEqual(["TBR-006", "CUSTOM"]);
    expect(commands).toContainEqual({ kind: "image", x: 0, y: 0, width: 720, height: 1008 });
    expect(overflows).toEqual([]);
  });

  it("draws no image slot when the card has no art", () => {
    const { commands } = layout({}, CustomCardArtMode.NONE.value);
    expect(commands.some((command) => command.kind === CustomCardFaceCommandKind.IMAGE.value)).toBe(false);
  });
});
