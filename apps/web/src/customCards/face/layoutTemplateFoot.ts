import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { buildFacePath } from "@/customCards/face/buildFacePath";
import { buildSectionTextCommands } from "@/customCards/face/buildSectionTextCommands";
import { buildSetGlyphPath } from "@/customCards/face/buildSetGlyphPath";
import { buildTemplateColorLayers } from "@/customCards/face/buildTemplateColorLayers";
import { buildTemplateLayer } from "@/customCards/face/buildTemplateLayer";
import type { FaceTextMeasurer } from "@/customCards/face/createFaceTextMeasurer";
import type { CustomCardFaceCommand } from "@/customCards/face/CustomCardFaceCommand";
import { CustomCardFaceCommandKind } from "@/customCards/face/CustomCardFaceCommandKind";
import { customCardFacePalette } from "@/customCards/face/customCardFacePalette";
import type { CustomCardFrameColor } from "@/customCards/face/CustomCardFrameColor";
import { customCardTemplateMetrics } from "@/customCards/face/customCardTemplateMetrics";
import { CustomCardTemplateShape } from "@/customCards/face/CustomCardTemplateShape";
import { customCardTemplateTextType } from "@/customCards/face/customCardTemplateTextType";
import { CustomCardTextBlock } from "@/customCards/face/CustomCardTextBlock";
import { fitCustomCardSections } from "@/customCards/face/fitCustomCardSections";
import { getTemplateBox } from "@/customCards/face/getTemplateBox";
import { getTemplateTextTheme } from "@/customCards/face/getTemplateTextTheme";
import { getTemplateX } from "@/customCards/face/getTemplateX";
import { getTemplateY } from "@/customCards/face/getTemplateY";

type Params = {
  facts: CustomCardFacts;
  shape: CustomCardTemplateShape;
  colors: readonly CustomCardFrameColor[];
  setName: string;
  glyphColors: { top: string; bottom: string };
  measure: FaceTextMeasurer;
};
type Result = { commands: CustomCardFaceCommand[]; cutBlocks: CustomCardTextBlock[] };
type BoxParams = Omit<Params, "facts"> & { block: CustomCardTextBlock; text: string; index: number; count: number };
type LayerParams = Pick<Params, "shape"> & {
  block: CustomCardTextBlock;
  color: CustomCardFrameColor;
  isColumn: boolean;
};

const COLUMN_GAP = 20;
const EMBLEM_SHARE = 0.2;
const CORNER_SHARE = 0.03;
const TEXT_LEFT = 505;
const TEXT_MARGIN = 65;
const TEXT_TOP = 38;
const WINDOW = { x: 78, y: 158, width: 337, height: 337 };
const EGG_WINDOW_Y = 162;
const EGG_BOX = { height: 720, visibleShare: 0.7933 };
const SECURITY_VISIBLE_SHARE = { digimon: 0.6448, other: 0.776 };
const COLUMN_TEXT_MARGIN = 19;
const VISIBLE_BOTTOM = {
  digimon: { inherited: 4095, security: 4005 },
  "digimon-tall": { inherited: 0, security: 0 },
  dual: { inherited: 0, security: 0 },
  egg: { inherited: 4020, security: 4010 },
  tamer: { inherited: 4095, security: 4010 },
  option: { inherited: 4095, security: 4010 },
} as const satisfies Record<CustomCardTemplateShape, { inherited: number; security: number }>;

function getBoxLayer({ block, shape, color, isColumn }: LayerParams): string {
  if (block === CustomCardTextBlock.SECURITY_EFFECT.value) {
    return `security-${shape === CustomCardTemplateShape.DIGIMON.value ? "digimon-" : ""}${color}`;
  }
  const isClosedBox = isColumn || shape === CustomCardTemplateShape.DIGI_EGG.value;
  return `inherited-${isClosedBox ? "egg-" : ""}${color}`;
}

function getBlocks(
  facts: CustomCardFacts,
  shape: CustomCardTemplateShape,
): { block: CustomCardTextBlock; text: string }[] {
  const inherited = {
    block: CustomCardTextBlock.INHERITED_EFFECT.value,
    text: facts.inheritedEffectText?.trim() ?? "",
  };
  const security = {
    block: CustomCardTextBlock.SECURITY_EFFECT.value,
    text: facts.securityEffectText?.trim() ?? "",
  };
  const printed = [inherited, security].filter(({ text }) => text !== "");
  if (printed.length > 0) {
    return printed;
  }
  const hasSecurityByDefault =
    shape === CustomCardTemplateShape.TAMER.value || shape === CustomCardTemplateShape.OPTION.value;
  return [hasSecurityByDefault ? security : inherited];
}

function layoutBox({ block, text, index, count, shape, colors, setName, glyphColors, measure }: BoxParams): Result {
  const { bandLeft, bandWidth, shapes } = customCardTemplateMetrics;
  const { footTop, footHeight } = shapes[shape];
  const isInherited = block === CustomCardTextBlock.INHERITED_EFFECT.value;
  const isColumn = count > 1;
  const width = (bandWidth - (count - 1) * COLUMN_GAP) / count;
  const x = bandLeft + index * (width + COLUMN_GAP);
  const columnColor = colors[index] ?? colors[0] ?? "white";
  const boxColors = isColumn ? [columnColor] : colors;
  const securityShare =
    shape === CustomCardTemplateShape.DIGIMON.value ? SECURITY_VISIBLE_SHARE.digimon : SECURITY_VISIBLE_SHARE.other;
  const columnHeight = footHeight * securityShare;
  const isInheritedColumn = isColumn && isInherited;
  const height = isInheritedColumn ? columnHeight / EGG_BOX.visibleShare : footHeight;
  const emblemScale = isInheritedColumn ? height / EGG_BOX.height : 1;
  const box = { x, y: footTop, width, height };
  const layer = getBoxLayer({ block, shape, color: columnColor, isColumn });
  const emblemWidth = bandWidth * EMBLEM_SHARE * emblemScale;
  const cornerWidth = bandWidth * CORNER_SHARE;
  const layers = isColumn
    ? [
        buildTemplateLayer({
          layer,
          box: { ...box, width: emblemWidth },
          source: { x: 0, y: 0, width: EMBLEM_SHARE, height: 1 },
        }),
        buildTemplateLayer({
          layer,
          box: { ...box, x: x + emblemWidth, width: width - emblemWidth - cornerWidth },
          source: { x: EMBLEM_SHARE, y: 0, width: 1 - EMBLEM_SHARE - CORNER_SHARE, height: 1 },
        }),
        buildTemplateLayer({
          layer,
          box: { ...box, x: x + width - cornerWidth, width: cornerWidth },
          source: { x: 1 - CORNER_SHARE, y: 0, width: CORNER_SHARE, height: 1 },
        }),
      ]
    : buildTemplateColorLayers({ colors, getLayer: (color) => getBoxLayer({ block, shape, color, isColumn }), box });
  const windowY = isColumn || shape === CustomCardTemplateShape.DIGI_EGG.value ? EGG_WINDOW_Y : WINDOW.y;
  const window = getTemplateBox({
    x: x + WINDOW.x * emblemScale,
    y: footTop + windowY * emblemScale,
    width: WINDOW.width * emblemScale,
    height: WINDOW.height * emblemScale,
  });
  const glyphSize = window.height * 0.72;
  const glyph = {
    seed: setName,
    x: window.x + (window.width - glyphSize) / 2,
    y: window.y + (window.height - glyphSize) / 2,
    size: glyphSize,
  };
  const emblem: CustomCardFaceCommand[] = isInherited
    ? [
        { kind: CustomCardFaceCommandKind.RECT.value, ...window, fill: customCardFacePalette.ink },
        buildFacePath({ path: buildSetGlyphPath({ ...glyph, half: "top" }), fill: glyphColors.top }),
        buildFacePath({ path: buildSetGlyphPath({ ...glyph, half: "bottom" }), fill: glyphColors.bottom }),
      ]
    : [];
  const textTop = footTop + TEXT_TOP;
  const textLeft = TEXT_LEFT * emblemScale;
  const textBottom = isColumn
    ? footTop + columnHeight - COLUMN_TEXT_MARGIN
    : VISIBLE_BOTTOM[shape][isInherited ? "inherited" : "security"];
  const textHeight = getTemplateY(textBottom - textTop);
  const fit = fitCustomCardSections({
    sections: text === "" ? [] : [{ block, text, fixedHeight: 0 }],
    width: getTemplateX(width - textLeft - TEXT_MARGIN),
    comfortableHeight: textHeight,
    maxHeight: textHeight,
    measure,
    type: customCardTemplateTextType,
  });
  const theme = getTemplateTextTheme({ ground: boxColors });
  return {
    commands: [
      ...layers,
      ...emblem,
      ...fit.sections.flatMap((section) =>
        buildSectionTextCommands({ section, fit, top: getTemplateY(textTop), x: getTemplateX(x + textLeft), theme }),
      ),
    ],
    cutBlocks: fit.sections.filter((section) => section.isCut).map((section) => section.block),
  };
}

export function layoutTemplateFoot({ facts, ...params }: Params): Result {
  if (params.shape === CustomCardTemplateShape.DIGIMON_TALL.value) {
    return { commands: [], cutBlocks: [] };
  }
  const blocks = getBlocks(facts, params.shape);
  const boxes = blocks.map((block, index) => layoutBox({ ...params, ...block, index, count: blocks.length }));
  return {
    commands: boxes.flatMap(({ commands }) => commands),
    cutBlocks: boxes.flatMap(({ cutBlocks }) => cutBlocks),
  };
}
