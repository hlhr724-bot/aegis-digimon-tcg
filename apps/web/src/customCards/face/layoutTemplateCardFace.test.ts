import { existsSync } from "node:fs";
import { join } from "node:path";
import { CustomCardArtMode } from "@aegis/shared/customCards/CustomCardArtMode";
import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { CardColor, CardKind } from "@aegis/shared/schema/enums";
import { describe, expect, it } from "vitest";
import { customCardFaceFonts } from "@/customCards/face/customCardFaceFonts";
import { CustomCardFaceCommandKind } from "@/customCards/face/CustomCardFaceCommandKind";
import { CustomCardFramedLine } from "@/customCards/face/CustomCardFramedLine";
import { CustomCardTextBlock } from "@/customCards/face/CustomCardTextBlock";
import { customCardFrameFills } from "@/customCards/face/customCardFrameFills";
import { layoutCustomCardFace } from "@/customCards/face/layoutCustomCardFace";
import type { MeasureText } from "@/customCards/face/MeasureText";
import { COLORS as cardColors } from "@/design/theme";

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

function layout(
  facts: Partial<CustomCardFacts> = {},
  artMode: CustomCardArtMode = CustomCardArtMode.FRAMED.value,
  hasTemplateFrame = true,
) {
  const { commands, overflows } = layoutCustomCardFace({
    facts: { ...digimon, ...facts },
    setName: "Tidebreak Relay",
    setCode: "TBR",
    cardNumber: 6,
    artMode,
    measureText,
    hasTemplateFrame,
  });
  const texts = commands.filter((command) => command.kind === CustomCardFaceCommandKind.TEXT.value);
  const layers = commands.filter((command) => command.kind === CustomCardFaceCommandKind.LAYER.value);
  return { commands, overflows, texts, layers, layerNames: layers.map((command) => command.layer) };
}

const longText = (length: number) => "Trash the top card of the deck. ".repeat(40).slice(0, length).trim();

const optionSide: Partial<CustomCardFacts> = {
  inheritedEffectText: undefined,
  optionName: "Abyssal Maelstrom",
  optionEffectText: "[Main] ＜Draw 2＞.",
  optionColors: [CardColor.Blue],
};
const ace: Partial<CustomCardFacts> = { overflowMemory: 3 };
const link: Partial<CustomCardFacts> = {
  inheritedEffectText: undefined,
  linkDp: 2000,
  linkRequirementText: "[Link] [Appmon] trait: Cost 1",
  linkEffectText: "[When Linking] ＜Draw 2＞.",
};
const threeColors = [CardColor.Blue, CardColor.Red, CardColor.Green];

describe("template card face", () => {
  it.each([
    { kind: CardKind.Digimon },
    { kind: CardKind.DigiEgg },
    { kind: CardKind.Tamer },
    { kind: CardKind.Digimon, securityEffectText: "[Security] Draw 1." },
    { kind: CardKind.Digimon, ...ace },
  ])("reuses the art inside the inherited window of $kind", (facts) => {
    const { commands } = layout(facts);
    const images = commands.filter((command) => command.kind === CustomCardFaceCommandKind.IMAGE.value);
    expect(images).toHaveLength(2);
    const [main, inherited] = images;
    expect(main!.isInherited).toBeUndefined();
    expect(inherited!.isInherited).toBe(true);
    expect(inherited!.y).toBeGreaterThan(main!.y + main!.height);
    expect(inherited!.y + inherited!.height).toBeLessThan(customCardLimits.faceHeight);
    expect(inherited!.x + inherited!.width).toBeLessThan(customCardLimits.faceWidth / 4);
  });

  it("only places a thumbnail in a framed card with an inherited window", () => {
    const images = (facts: Partial<CustomCardFacts>, mode: CustomCardArtMode) =>
      layout(facts, mode).commands.filter((command) => command.kind === CustomCardFaceCommandKind.IMAGE.value);
    expect(images({}, CustomCardArtMode.NONE.value)).toHaveLength(0);
    expect(images({}, CustomCardArtMode.FULL.value)).toHaveLength(1);
    for (const facts of [link, optionSide, { level: 6 }, { securityEffectText: "[Security] Draw 1." }]) {
      expect(images({ ...facts, inheritedEffectText: undefined }, CustomCardArtMode.FRAMED.value)).toHaveLength(1);
    }
  });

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
    expect(first?.source.x).toBe(0);
    expect(second?.source.x).toBeCloseTo(first!.source.width);
    expect(second!.source.x + second!.source.width).toBeCloseTo(1);
    expect(second?.x).toBeCloseTo(customCardLimits.faceWidth / 2);
    expect(second?.x).toBeCloseTo((first?.x ?? 0) + (first?.width ?? 0));
  });

  it("shares one number and one ring across all colors at the same level and cost", () => {
    const evoCosts = [CardColor.Purple, CardColor.Black].map((color) => ({ color, level: 3, memoryCost: 2 }));
    const { texts, layers, layerNames } = layout({ evoCosts });
    expect(layerNames.filter((name) => name.startsWith("evo-ring"))).toEqual(["evo-ring-first"]);
    const discs = layers.filter(({ layer }) => layer.startsWith("evo-disc"));
    expect(discs.map(({ layer }) => layer)).toEqual(["evo-disc-purple", "evo-disc-black"]);
    expect(discs[0]!.clipPath).toBeTruthy();
    expect(discs[0]!.clipPath).not.toEqual(discs[1]!.clipPath);
    const numbers = texts.filter(({ text }) => text === "Lv.3" || text === "2");
    expect(numbers.map(({ text }) => text)).toEqual(["Lv.3", "2"]);
    expect(numbers[0]!.x).toEqual(numbers[1]!.x);
  });

  it("keeps different costs next to their level and combines colors sharing a price", () => {
    const { commands, texts, layerNames } = layout({
      evoCosts: [
        { color: CardColor.Blue, level: 4, memoryCost: 0 },
        { color: CardColor.Red, level: 3, memoryCost: 2 },
        { color: CardColor.Yellow, level: 4, memoryCost: 20 },
        { color: CardColor.Purple, level: 4, memoryCost: 0 },
      ],
    });
    expect(layerNames.filter((name) => name.startsWith("evo-ring"))).toEqual(["evo-ring-first", "evo-ring"]);
    const levels = texts.filter(({ text }) => text.startsWith("Lv.") && text.length > 3);
    expect(levels.map(({ text }) => text)).toEqual(["Lv.4", "Lv.3"]);
    const costs = texts.filter(({ text }) => ["0", "20", "2"].includes(text));
    expect(costs.map(({ text }) => text)).toEqual(["0", "20", "2"]);
    expect(costs[0]!.x).toBeGreaterThan(levels[0]!.x);
    expect(costs[1]!.x).toBeGreaterThan(costs[0]!.x);
    expect(costs[2]!.x).toEqual(levels[1]!.x);
    const fills = commands.flatMap((command) =>
      command.kind === CustomCardFaceCommandKind.PATH.value ? [command.fill] : [],
    );
    expect(fills).toEqual(
      expect.arrayContaining([customCardFrameFills.blue, customCardFrameFills.purple, customCardFrameFills.yellow]),
    );
  });

  it("fits seven different two-digit costs on one level without reaching the signature", () => {
    const evoCosts = COLORS.filter((color) => color !== CardColor.None).map((color, index) => ({
      color,
      level: 3,
      memoryCost: customCardLimits.evoMemoryCostMax - index,
    }));
    const { texts, layerNames } = layout({ evoCosts });
    expect(layerNames.filter((name) => name.startsWith("evo-ring"))).toEqual(["evo-ring-first"]);
    const costs = texts.filter(({ text }) => /^\d{2}$/.test(text));
    expect(costs.map(({ text }) => text)).toEqual(evoCosts.map(({ memoryCost }) => String(memoryCost)));
    expect(costs).toHaveLength(customCardLimits.evoCostsMax);
    for (const [index, cost] of costs.entries()) {
      const right = cost.x + cost.font.size / 2;
      const next = costs[index + 1];
      expect(right).toBeLessThan(next ? next.x - next.font.size / 2 : customCardLimits.faceWidth * 0.9);
    }
  });

  it("keeps a full-length effect text below four digivolution costs", () => {
    const evoCosts = [3, 4, 5, 6].map((level) => ({ color: CardColor.Blue, level, memoryCost: 3 }));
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
    "prints the security text of a %s with an inherited effect after its digivolution lines",
    (kind) => {
      const { texts, layerNames, overflows } = layout({
        kind,
        effectText: "[Digivolve] [Phascomon]: Cost 2\n[On Play] ＜Draw 1＞.\n[Rule] Trait: Has [Dark Animal] Type.",
        securityEffectText: "[Security] Gain 1 memory.",
      });
      const labels = ["Digivolve", "Security", "On Play", "Rule", "Your Turn"];
      const printed = labels.map((label) => texts.filter(({ text, isSideways }) => text === label && !isSideways));
      expect(printed.map((found) => found.length)).toEqual(labels.map(() => 1));
      const rows = printed.map(([found]) => found!.y);
      expect(rows).toEqual([...rows].sort((above, below) => above - below));
      expect(layerNames.filter((name) => name.startsWith("security-"))).toEqual([]);
      expect(layerNames.filter((name) => name.startsWith("inherited-"))).toHaveLength(1);
      expect(overflows).toEqual([]);
    },
  );

  it("labels a security text that moves to the main box without its timing", () => {
    const { texts } = layout({ securityEffectText: "Gain 1 memory." });
    expect(texts.map(({ text }) => text)).toEqual(expect.arrayContaining(["Security", "Gain 1 memory."]));
  });

  it("keeps the security box of a card without an inherited effect", () => {
    const { texts, layerNames } = layout({
      inheritedEffectText: undefined,
      securityEffectText: "[Security] Gain 1 memory.",
    });
    const getY = (label: string) => texts.find(({ text }) => text === label)?.y ?? 0;
    expect(layerNames).toContain("security-digimon-blue");
    expect(getY("Security")).toBeGreaterThan(getY("Fathomon"));
  });

  it("frames each digivolution line apart from the next line", () => {
    const { commands, texts } = layout({
      effectText:
        "[Digivolve] Lv.4 w/[Shambala] trait: Cost 3\n[DNA Digivolve] Yellow/Red Lv.4 + Black Lv.4: Cost 0\n[On Play] ＜Draw 1＞.",
    });
    const getRows = (path: string) => [...path.matchAll(/[ML][\d.-]+ ([\d.-]+)/g)].map(([, y]) => Number(y));
    const frames = commands.flatMap((command) =>
      command.kind === CustomCardFaceCommandKind.PATH.value && command.stroke ? [command] : [],
    );
    const capsules = frames.filter(({ fill }) => fill === CustomCardFramedLine.DIGIVOLVE.fill);
    expect(capsules).toHaveLength(2);
    const [digivolve, dna] = capsules.map(({ path }) => getRows(path));
    const fontSize = texts.find(({ text }) => text.startsWith("Lv.4 w/"))!.font.size;
    expect(Math.min(...dna!) - Math.max(...digivolve!)).toBeGreaterThan(fontSize * 0.35);
    expect(capsules[1]!.stroke).toMatchObject({
      stops: [
        [0, customCardFrameFills.yellow],
        [0.5, customCardFrameFills.red],
        [1, customCardFrameFills.black],
      ],
    });
    expect(texts.map(({ text }) => text).join(" ")).not.toMatch(/yellow|black/i);
  });

  it("shrinks a long digivolution line before it wraps", () => {
    const line = "Lv.4 w/[Numemon]/[Monzaemon] in its name: Cost 3";
    const { texts } = layout({ effectText: `[Digivolve] ${line}\n${longText(500)}` });
    expect(texts.map(({ text }) => text)).toContain(line);
  });

  it("places the rule strip on the right of the effect box", () => {
    const { commands } = layout({ effectText: "[On Play] ＜Draw 1＞.\n[Rule] Name: Also treated as [Sukamon]." });
    const strip = commands.find(
      (command) =>
        command.kind === CustomCardFaceCommandKind.PATH.value &&
        command.fill === CustomCardFramedLine.RULE.fill &&
        command.stroke === CustomCardFramedLine.RULE.stroke,
    );
    const path = strip?.kind === CustomCardFaceCommandKind.PATH.value ? strip.path : "";
    const columns = [...path.matchAll(/[ML]([\d.-]+) /g)].map(([, x]) => Number(x));
    expect(Math.min(...columns)).toBeGreaterThan(customCardLimits.faceWidth * 0.3);
    expect(Math.max(...columns)).toBeGreaterThan(customCardLimits.faceWidth * 0.9);
    expect(Math.max(...columns)).toBeLessThan(customCardLimits.faceWidth * 0.95);
  });

  it("uses the taller window only for a high-level Digimon without foot text", () => {
    const noFoot = { inheritedEffectText: undefined };
    expect(layout({ ...noFoot, level: 6 }).layerNames).toContain("background-digimon-tall");
    expect(layout({ level: 6 }).layerNames).not.toContain("background-digimon-tall");
    expect(layout({ ...noFoot, level: 5 }).layerNames).not.toContain("background-digimon-tall");
  });

  it("prints the Option side of a Dual Card below the Digimon side", () => {
    const { texts, layerNames, overflows } = layout(optionSide);
    const getY = (text: string) => texts.find((command) => command.text === text)?.y ?? 0;
    expect(texts.map(({ text }) => text)).toEqual(expect.arrayContaining(["DIGIMON/OPTION", "Use", "7", "Main"]));
    expect(layerNames).toEqual(expect.arrayContaining(["background-dual", "dual-blue", "cost-dual"]));
    expect(layerNames.filter((name) => /^(inherited|security|outline)-/.test(name))).toEqual([]);
    const rows = ["Draw 1", "Fathomon", "Abyssal Maelstrom", "Draw 2"].map(getY);
    expect(rows).toEqual([...rows].sort((left, right) => left - right));
    expect(rows[0]).toBeGreaterThan(0);
    expect(overflows).toEqual([]);
  });

  it("tints the lower frame and the Option box with the option colors", () => {
    const { commands, layerNames } = layout({
      ...optionSide,
      colors: [CardColor.Red, CardColor.Blue],
      optionColors: [CardColor.Blue],
    });
    expect(layerNames.filter((name) => name.startsWith("dual-"))).toEqual([
      "dual-red",
      "dual-blue",
      "dual-blue",
      "dual-blue",
    ]);
    const fills = commands.flatMap((command) =>
      command.kind === CustomCardFaceCommandKind.PATH.value ? [command.fill] : [],
    );
    expect(fills).toContain(customCardFrameFills.blue);
    expect(fills).not.toContain(customCardFrameFills.red);
  });

  it("uses only stored layers for a Dual Card of any color", () => {
    const missing = COLORS.flatMap((color) =>
      [undefined, 5].flatMap(
        (playCost) => layout({ ...optionSide, colors: [color], optionColors: [color], playCost }).layerNames,
      ),
    ).filter((name) => !existsSync(join(FRAME_DIRECTORY, `${name}.webp`)));
    expect(missing).toEqual([]);
  });

  it("reports an Option name and effect that do not fit in the Option box", () => {
    const { overflows, texts } = layout({
      ...optionSide,
      optionName: "W".repeat(400),
      optionEffectText: longText(1280),
    });
    expect(overflows).toEqual([CustomCardTextBlock.OPTION_NAME.value, CustomCardTextBlock.OPTION_EFFECT.value]);
    expect(Math.max(...texts.map((command) => command.y))).toBeLessThan(customCardLimits.faceHeight - 20);
  });

  it("ignores the Option side of a card that is not a Digimon", () => {
    const { texts, layerNames } = layout({ ...optionSide, kind: CardKind.Tamer });
    expect(layerNames).toContain("background-tamer");
    expect(texts.map(({ text }) => text)).not.toContain("Abyssal Maelstrom");
  });

  it("prints the ACE frame, logo and Overflow bar and keeps the inherited text", () => {
    const { texts, layerNames, overflows } = layout(ace);
    expect(layerNames).toEqual(expect.arrayContaining(["ace-blue", "ace-logo", "ace-bar"]));
    expect(layerNames.filter((name) => /^(background|inherited|security)-/.test(name))).toEqual([]);
    const words = texts.map(({ text }) => text);
    expect(words).toEqual(expect.arrayContaining(["-3", "Your Turn"]));
    expect(words.join(" ")).toContain("lose 3 memory");
    expect(overflows).toEqual([]);
  });

  it.each([1, 10])("prints the Overflow of %i that the author chose", (overflowMemory) => {
    const words = layout({ ...ace, level: 4, overflowMemory }).texts.map(({ text }) => text);
    expect(words).toContain(`-${overflowMemory}`);
    expect(words.join(" ")).toContain(`lose ${overflowMemory} memory`);
  });

  it("uses only stored layers for an ACE of any color", () => {
    const missing = COLORS.flatMap((color) => layout({ ...ace, colors: [color] }).layerNames).filter(
      (name) => !existsSync(join(FRAME_DIRECTORY, `${name}.webp`)),
    );
    expect(missing).toEqual([]);
  });

  it("reports an inherited text that does not fit below the Overflow bar", () => {
    const { overflows, texts } = layout({ ...ace, inheritedEffectText: longText(1000) });
    expect(overflows).toEqual([CustomCardTextBlock.INHERITED_EFFECT.value]);
    expect(Math.max(...texts.map((command) => command.y))).toBeLessThan(customCardLimits.faceHeight);
  });

  it.each([
    { kind: CardKind.Digimon, layer: "background-digimon" },
    { kind: CardKind.Option, layer: "background-option" },
  ])("prints the link box of a $kind in place of the inherited box", ({ kind, layer }) => {
    const { texts, layerNames, overflows } = layout({ ...link, kind });
    const words = texts.map(({ text }) => text);
    expect(words).toEqual(expect.arrayContaining(["LINK", "+2000", "Link", "When Linking", "Draw 2", "Draw 1"]));
    expect(words.join(" ")).toContain("trait: Cost 1");
    expect(layerNames).toContain(layer);
    expect(layerNames.filter((name) => /^(inherited|security)-/.test(name))).toEqual([]);
    const effectY = texts.find(({ text }) => text === "Draw 1")?.y ?? 0;
    const linkY = texts.find(({ text }) => text === "Draw 2")?.y ?? 0;
    expect(linkY).toBeGreaterThan(effectY);
    expect(overflows).toEqual([]);
  });

  it.each([CardKind.Digimon, CardKind.Option])("prints the security text of a Link %s in the main box", (kind) => {
    const { texts, layerNames, overflows } = layout({ ...link, kind, securityEffectText: "[Security] Gain 1 memory." });
    const security = texts.find(({ text }) => text === "Security")?.y ?? 0;
    expect(security).toBeGreaterThan(0);
    expect(security).toBeLessThan(texts.find(({ text }) => text === "Draw 2")?.y ?? 0);
    expect(layerNames.filter((name) => /^(inherited|security)-/.test(name))).toEqual([]);
    expect(overflows).toEqual([]);
  });

  it("uses only stored layers for a Link card of any color and cost", () => {
    const missing = [CardKind.Digimon, CardKind.Option]
      .flatMap((kind) =>
        COLORS.flatMap((color) =>
          [undefined, 5].flatMap((playCost) =>
            [3, 6].flatMap((level) => layout({ ...link, kind, colors: [color], playCost, level }).layerNames),
          ),
        ),
      )
      .filter((name) => !existsSync(join(FRAME_DIRECTORY, `${name}.webp`)));
    expect(missing).toEqual([]);
  });

  it("reports a link effect that does not fit in the link box", () => {
    const { overflows, texts } = layout({ ...link, linkEffectText: longText(1000) });
    expect(overflows).toEqual([CustomCardTextBlock.LINK_EFFECT.value]);
    expect(Math.max(...texts.map((command) => command.y))).toBeLessThan(customCardLimits.faceHeight);
  });

  it("keeps the link facts when the frame layers are missing", () => {
    const words = layout(link, undefined, false)
      .texts.map(({ text }) => text)
      .join(" ");
    expect(words).toContain("LINK EFFECT");
    expect(words).toContain("+2000 DP");
    expect(words).toContain("trait: Cost 1");
    expect(words).toContain("Draw 2");
  });

  it("leaves the colored first row of the inherited layer out", () => {
    const { layers } = layout({ colors: [CardColor.Black, CardColor.Red] });
    const boxes = layers.filter((command) => command.layer.startsWith("inherited-"));
    expect(boxes).toHaveLength(2);
    for (const { source } of boxes) {
      expect(source?.y).toBeCloseTo(1 / 179);
    }
  });

  it.each([[CardColor.Purple, CardColor.Black], threeColors].map((colors) => ({ colors })))(
    "aligns the backdrop, outline, effect, name and foot for $colors",
    ({ colors }) => {
      const { commands, layers } = layout({ colors }, CustomCardArtMode.NONE.value);
      const backdrop = commands.filter(
        (command) =>
          command.kind === CustomCardFaceCommandKind.RECT.value &&
          typeof command.fill === "object" &&
          "line" in command.fill,
      );
      for (let index = 1; index < colors.length; index += 1) {
        const x = (customCardLimits.faceWidth * index) / colors.length;
        expect(backdrop[index]).toMatchObject({ x });
        const color = colors[index]!.toLowerCase();
        for (const prefix of ["outline-digimon", "effect", "name-level", "inherited"]) {
          const slices = layers.filter((layer) => layer.layer === `${prefix}-${color}`);
          expect(slices.length).toBeGreaterThan(0);
          for (const slice of slices) {
            expect(slice.x).toBeCloseTo(x);
          }
        }
      }
    },
  );

  it("shows every color of a three-color Dual Card in its frame", () => {
    const { layerNames } = layout({ ...optionSide, colors: threeColors });
    expect(new Set(layerNames.filter((name) => name.startsWith("dual-")))).toEqual(
      new Set(["dual-blue", "dual-red", "dual-green"]),
    );
  });

  it("prints a dash for a Digimon without a level and nothing for a Tamer", () => {
    const printed = (facts: Partial<CustomCardFacts>, hasTemplateFrame: boolean) =>
      layout({ level: undefined, evoCosts: [], ...facts }, undefined, hasTemplateFrame).texts.map(({ text }) => text);
    for (const hasTemplateFrame of [true, false]) {
      expect(printed({}, hasTemplateFrame)).toEqual(expect.arrayContaining(["Lv.", "-"]));
      expect(printed({ kind: CardKind.Tamer }, hasTemplateFrame)).not.toContain("Lv.");
    }
  });

  it("joins the two forms of a card with a slash", () => {
    for (const hasTemplateFrame of [true, false]) {
      const { texts } = layout({ form: "God", secondForm: "Appmon" }, undefined, hasTemplateFrame);
      expect(texts.map(({ text }) => text).join(" ")).toContain("God/Appmon");
    }
  });

  it("keeps the Overflow and the third color when the frame layers are missing", () => {
    const { texts, commands } = layout({ ...ace, colors: threeColors }, undefined, false);
    const words = texts.map(({ text }) => text).join(" ");
    expect(words).toContain("Overflow -3");
    expect(words).toContain("lose 3 memory");
    expect(commands).toContainEqual(
      expect.objectContaining({
        kind: CustomCardFaceCommandKind.RECT.value,
        x: (customCardLimits.faceWidth * 2) / 3,
        fill: cardColors.Green.knock,
      }),
    );
  });

  it("leaves the frame out of a finished card image", () => {
    expect(layout({}, CustomCardArtMode.FULL.value).layerNames).toEqual([]);
  });
});
