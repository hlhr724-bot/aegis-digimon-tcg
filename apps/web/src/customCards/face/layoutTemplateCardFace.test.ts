import { existsSync } from "node:fs";
import { join } from "node:path";
import { CustomCardArtMode } from "@aegis/shared/customCards/CustomCardArtMode";
import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { CardColor, CardKind } from "@aegis/shared/schema/enums";
import { describe, expect, it } from "vitest";
import { customCardFaceFonts } from "@/customCards/face/customCardFaceFonts";
import { CustomCardFaceCommandKind } from "@/customCards/face/CustomCardFaceCommandKind";
import { CustomCardTextBlock } from "@/customCards/face/CustomCardTextBlock";
import { layoutCustomCardFace } from "@/customCards/face/layoutCustomCardFace";
import type { MeasureText } from "@/customCards/face/MeasureText";

const FRAME_DIRECTORY = join(process.cwd(), "public/custom-cards/frame");
const COLORS = Object.values(CardColor);

const measureText: MeasureText = ({ text, font }) =>
  Array.from(text).length * Number(/([\d.]+)px/.exec(font)?.[1]) * 0.46;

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
  types: ["Aquabeast"],
  effectText: "[On Play] ＜Draw 1＞.",
  inheritedEffectText: "[Your Turn] This Digimon gets +2000 DP.",
  rarity: "SR",
};

function layout(facts: Partial<CustomCardFacts> = {}, artMode: CustomCardArtMode = CustomCardArtMode.FRAMED.value) {
  const { commands, overflows } = layoutCustomCardFace({
    facts: { ...digimon, ...facts },
    setName: "Tidebreak Relay",
    setCode: "TBR",
    cardNumber: 6,
    artMode,
    measureText,
    hasTemplateFrame: true,
  });
  const texts = commands.filter((command) => command.kind === CustomCardFaceCommandKind.TEXT.value);
  const layers = commands.filter((command) => command.kind === CustomCardFaceCommandKind.LAYER.value);
  return { commands, overflows, texts, layers, layerNames: layers.map((command) => command.layer) };
}

const longText = (length: number) => "Trash the top card of the deck. ".repeat(40).slice(0, length).trim();

describe("template card face", () => {
  it("prints the facts over the frame layers of its color", () => {
    const { texts, layerNames, overflows } = layout();
    expect(texts.map((command) => command.text)).toEqual(
      expect.arrayContaining(["7", "000", "DP", "5", "Lv.4", "3", "Fathomon", "TBR-006", "SR", "On Play", "Draw 1"]),
    );
    expect(layerNames).toEqual(
      expect.arrayContaining(["background-digimon", "outline-digimon-blue", "name-level-blue", "inherited-blue"]),
    );
    expect(overflows).toEqual([]);
  });

  it("prints numbers in the numbers font and words in the text font", () => {
    const { texts } = layout();
    const getTexts = (family: string) => texts.filter(({ font }) => font.family === family).map(({ text }) => text);
    expect(getTexts(customCardFaceFonts.numbers).sort()).toEqual(
      ["7", "7", "000", "DP", "Lv.", "5", "Lv.4", "3", "TBR-006", "SR"].sort(),
    );
    expect(getTexts(customCardFaceFonts.text)).toEqual(
      expect.arrayContaining(["Fathomon", "DIGIMON", "On Play", "Draw 1", "Your Turn", "Vaccine"]),
    );
  });

  it.each(Object.values(CardKind))("uses only stored layers for a %s of any color and cost", (kind) => {
    const missing = COLORS.flatMap((color) =>
      [undefined, 5].flatMap((playCost) =>
        [undefined, "[Security] Draw 1 card."].flatMap((securityEffectText) => {
          const evoCosts = [4, 5].map((level) => ({ color, level, memoryCost: 3 }));
          const facts = { kind, colors: [color], playCost, securityEffectText, evoCosts };
          return [
            ...layout(facts).layerNames,
            ...layout({ ...facts, level: 6, inheritedEffectText: undefined }).layerNames,
          ];
        }),
      ),
    ).filter((name) => !existsSync(join(FRAME_DIRECTORY, `${name}.webp`)));
    expect(missing).toEqual([]);
  });

  it("paints the custom mark after every frame layer", () => {
    const { commands } = layout();
    const lastLayer = commands.map((command) => command.kind).lastIndexOf(CustomCardFaceCommandKind.LAYER.value);
    const markLetters = commands.flatMap((command, index) =>
      command.kind === CustomCardFaceCommandKind.TEXT.value && command.isSideways
        ? [{ index, text: command.text }]
        : [],
    );
    expect(markLetters.map(({ text }) => text).join("")).toBe("CUSTOM");
    expect(markLetters[0]?.index).toBeGreaterThan(lastLayer);
    expect(markLetters.at(-1)?.index).toBe(commands.length - 1);
  });

  it("splits the colored layers of a two-color card in halves", () => {
    const { layers } = layout({ colors: [CardColor.Blue, CardColor.Yellow] });
    const [first, second] = ["name-level-blue", "name-level-yellow"].map((name) =>
      layers.find((command) => command.layer === name),
    );
    expect(first?.source).toMatchObject({ x: 0, width: 0.5 });
    expect(second?.source).toMatchObject({ x: 0.5, width: 0.5 });
    expect(second?.x).toBeCloseTo((first?.x ?? 0) + (first?.width ?? 0));
  });

  it("keeps a full-length effect text below four digivolution costs", () => {
    const evoCosts = [3, 4, 5, 6].map((memoryCost) => ({ color: CardColor.Blue, level: 4, memoryCost }));
    const text = longText(1000);
    const { texts, layers, overflows } = layout({ effectText: text, evoCosts });
    const lines = texts.filter(
      (command) => text.includes(command.text) && command.font.family === customCardFaceFonts.text,
    );
    expect(lines.map((command) => command.text).join(" ")).toBe(text);
    expect(overflows).toEqual([]);
    const ringBottoms = layers
      .filter((command) => command.layer.startsWith("evo-ring"))
      .map((ring) => ring.y + ring.height);
    expect(ringBottoms).toHaveLength(4);
    expect(Math.max(...ringBottoms)).toBeLessThan(Math.min(...lines.map((line) => line.y - line.font.size)));
  });

  it("reports each block that does not fit", () => {
    const { overflows, texts } = layout({
      name: "W".repeat(120),
      types: Array(8).fill("Ancient Dragonkin Warrior Kings"),
      inheritedEffectText: longText(1000),
    });
    expect(overflows).toEqual([
      CustomCardTextBlock.NAME.value,
      CustomCardTextBlock.TRAITS.value,
      CustomCardTextBlock.INHERITED_EFFECT.value,
    ]);
    expect(Math.max(...texts.map((command) => command.y))).toBeLessThan(customCardLimits.faceHeight);
  });

  it.each([CardKind.Digimon, CardKind.Tamer, CardKind.Option, CardKind.DigiEgg])(
    "keeps the inherited and security boxes of a %s level and inside the card",
    (kind) => {
      const securityEffectText = "[Security] Draw 1 card.";
      const short = layout({ kind, securityEffectText });
      expect(short.overflows).toEqual([]);
      const { layers, texts, overflows } = layout({ kind, securityEffectText, inheritedEffectText: longText(1000) });
      expect(overflows).toEqual([CustomCardTextBlock.INHERITED_EFFECT.value]);
      const getBottom = (prefix: string, visibleShare: number) => {
        const box = layers.find((command) => command.layer.startsWith(prefix));
        return (box?.y ?? 0) + (box?.height ?? 0) * visibleShare;
      };
      const inheritedBottom = getBottom("inherited-egg-", 142 / 179);
      const securityBottom = getBottom("security-", kind === CardKind.Digimon ? 118 / 183 : 142 / 183);
      expect(Math.abs(inheritedBottom - securityBottom)).toBeLessThan(1);
      expect(inheritedBottom).toBeLessThan(customCardLimits.faceHeight - 16);
      expect(Math.max(...texts.map((command) => command.y))).toBeLessThan(inheritedBottom);
    },
  );

  it("uses the taller window only for a high-level Digimon without foot text", () => {
    const noFoot = { inheritedEffectText: undefined };
    expect(layout({ ...noFoot, level: 6 }).layerNames).toContain("background-digimon-tall");
    expect(layout({ level: 6 }).layerNames).not.toContain("background-digimon-tall");
    expect(layout({ ...noFoot, level: 5 }).layerNames).not.toContain("background-digimon-tall");
  });

  it("leaves the frame out of a finished card image", () => {
    expect(layout({}, CustomCardArtMode.FULL.value).layerNames).toEqual([]);
  });
});
