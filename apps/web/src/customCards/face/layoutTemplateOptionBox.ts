import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { buildChamferedPath } from "@/customCards/face/buildChamferedPath";
import { buildFacePath } from "@/customCards/face/buildFacePath";
import { buildFaceText } from "@/customCards/face/buildFaceText";
import { buildSectionTextCommands } from "@/customCards/face/buildSectionTextCommands";
import type { FaceTextMeasurer } from "@/customCards/face/createFaceTextMeasurer";
import type { CustomCardFaceCommand, FaceBox } from "@/customCards/face/CustomCardFaceCommand";
import { customCardFacePalette } from "@/customCards/face/customCardFacePalette";
import type { CustomCardFrameColor } from "@/customCards/face/CustomCardFrameColor";
import { customCardFrameFills } from "@/customCards/face/customCardFrameFills";
import { customCardTemplateMetrics } from "@/customCards/face/customCardTemplateMetrics";
import { customCardTemplateTextType } from "@/customCards/face/customCardTemplateTextType";
import { CustomCardTextBlock } from "@/customCards/face/CustomCardTextBlock";
import { fitCustomCardSections } from "@/customCards/face/fitCustomCardSections";
import { getCenteredBaseline } from "@/customCards/face/getCenteredBaseline";
import { getTemplateBox } from "@/customCards/face/getTemplateBox";
import { getTemplateFont } from "@/customCards/face/getTemplateFont";
import { getTemplateTextTheme } from "@/customCards/face/getTemplateTextTheme";
import { getTemplateX } from "@/customCards/face/getTemplateX";
import { getTemplateY } from "@/customCards/face/getTemplateY";
import { layoutTemplateName } from "@/customCards/face/layoutTemplateName";

type Params = {
  facts: CustomCardFacts;
  colors: readonly CustomCardFrameColor[];
  measure: FaceTextMeasurer;
};
type Result = { commands: CustomCardFaceCommand[]; cutBlocks: CustomCardTextBlock[] };
type Corners = { topLeft?: number; topRight?: number; bottomRight?: number; bottomLeft?: number };
type PartParams = { box: FaceBox; fill: string; corners?: Corners };
type TintedPartParams = Omit<PartParams, "fill"> & { colors: readonly CustomCardFrameColor[] };

const { bandLeft, bandWidth, textLeft, textRight, shapes } = customCardTemplateMetrics;
const { footTop, footHeight } = shapes.dual;
const RIGHT = bandLeft + bandWidth;
const CORNER = 7;
const EDGE = 5;
const NAME_BAND_HEIGHT = 172;
const NAME_GAP = 12;
const NAME_CENTER_Y = footTop + NAME_BAND_HEIGHT / 2;
const TEXT_PADDING = 22;
const USE = { width: 344, labelCenterX: 118, labelSize: 21, costX: 244, costWidth: 196, costSize: 38, corner: 10 };
const COLOR_PANEL = { width: 331, firstBar: 24, barStep: 42, barWidth: 31, barInset: 16, unlitFill: "#bbbbbb" };
const COLOR_BARS = Object.keys(customCardFrameFills) as CustomCardFrameColor[];
const NAME_LEFT = bandLeft + USE.costX + USE.costWidth;
const NAME_RIGHT = RIGHT - COLOR_PANEL.width;
const NAME = {
  centerX: (NAME_LEFT + NAME_RIGHT) / 2,
  centerY: NAME_CENTER_Y,
  width: NAME_RIGHT - NAME_LEFT - 90,
  sizes: { max: 34, twoLineMax: 18, min: 13 },
};

function buildPart({ box, fill, corners }: PartParams): CustomCardFaceCommand {
  return buildFacePath({ path: buildChamferedPath({ ...getTemplateBox(box), ...corners }), fill });
}

function buildTintedPart({ box, colors, corners = {} }: TintedPartParams): CustomCardFaceCommand[] {
  const width = box.width / colors.length;
  return colors.map((color, index) => {
    const isFirst = index === 0;
    const isLast = index === colors.length - 1;
    return buildPart({
      box: { ...box, x: box.x + index * width, width },
      fill: customCardFrameFills[color],
      corners: {
        topLeft: isFirst ? corners.topLeft : 0,
        bottomLeft: isFirst ? corners.bottomLeft : 0,
        topRight: isLast ? corners.topRight : 0,
        bottomRight: isLast ? corners.bottomRight : 0,
      },
    });
  });
}

function buildUseCost(playCost: number | undefined): CustomCardFaceCommand[] {
  const baseline = (size: number) => getCenteredBaseline({ centerY: getTemplateY(NAME_CENTER_Y), size });
  return [
    buildPart({
      box: { x: bandLeft, y: footTop, width: USE.width, height: NAME_BAND_HEIGHT },
      fill: "#d3d3d3",
      corners: { topLeft: CORNER },
    }),
    buildFaceText({
      text: "Use",
      x: getTemplateX(bandLeft + USE.labelCenterX),
      y: baseline(USE.labelSize),
      font: getTemplateFont({ family: "text", size: USE.labelSize }),
      fill: customCardFacePalette.ink,
    }),
    buildPart({
      box: { x: bandLeft + USE.costX, y: footTop, width: USE.costWidth, height: NAME_BAND_HEIGHT },
      fill: customCardFacePalette.ink,
      corners: { topLeft: USE.corner, topRight: USE.corner, bottomRight: USE.corner, bottomLeft: USE.corner },
    }),
    ...(playCost === undefined
      ? []
      : [
          buildFaceText({
            text: String(playCost),
            x: getTemplateX(bandLeft + USE.costX + USE.costWidth / 2),
            y: baseline(USE.costSize),
            font: getTemplateFont({ family: "numbers", size: USE.costSize }),
          }),
        ]),
  ];
}

function buildColorRequirement(colors: readonly CustomCardFrameColor[]): CustomCardFaceCommand[] {
  const { width, firstBar, barStep, barWidth, barInset, unlitFill } = COLOR_PANEL;
  return [
    buildPart({
      box: { x: RIGHT - width, y: footTop, width, height: NAME_BAND_HEIGHT },
      fill: customCardFacePalette.ink,
      corners: { topRight: CORNER },
    }),
    ...COLOR_BARS.map((color, index) =>
      buildPart({
        box: {
          x: RIGHT - width + firstBar + index * barStep,
          y: footTop + barInset,
          width: barWidth,
          height: NAME_BAND_HEIGHT - 2 * barInset,
        },
        fill: colors.includes(color) ? customCardFrameFills[color] : unlitFill,
      }),
    ),
  ];
}

export function layoutTemplateOptionBox({ facts, colors, measure }: Params): Result {
  const { optionName = "", optionEffectText = "", playCost } = facts;
  const textTop = footTop + NAME_BAND_HEIGHT + NAME_GAP;
  const textHeight = getTemplateY(footTop + footHeight - textTop - 2 * TEXT_PADDING);
  const name = layoutTemplateName({ name: optionName, ...NAME, colors, measure });
  const fit = fitCustomCardSections({
    sections:
      optionEffectText.trim() === ""
        ? []
        : [{ block: CustomCardTextBlock.OPTION_EFFECT.value, text: optionEffectText, fixedHeight: 0 }],
    width: getTemplateX(textRight - textLeft),
    comfortableHeight: textHeight,
    maxHeight: textHeight,
    measure,
    type: customCardTemplateTextType,
  });
  return {
    commands: [
      buildPart({
        box: { x: bandLeft - EDGE, y: footTop - EDGE, width: bandWidth + 2 * EDGE, height: footHeight + 2 * EDGE },
        fill: customCardFacePalette.ink,
        corners: { topLeft: CORNER, topRight: CORNER, bottomRight: CORNER, bottomLeft: CORNER },
      }),
      ...buildTintedPart({
        box: { x: bandLeft, y: footTop, width: bandWidth, height: NAME_BAND_HEIGHT },
        colors,
        corners: { topLeft: CORNER, topRight: CORNER },
      }),
      ...buildTintedPart({
        box: { x: bandLeft, y: textTop, width: bandWidth, height: footTop + footHeight - textTop },
        colors,
        corners: { bottomLeft: CORNER, bottomRight: CORNER },
      }),
      ...buildUseCost(playCost),
      ...buildColorRequirement(colors),
      ...name.commands,
      ...fit.sections.flatMap((section) =>
        buildSectionTextCommands({
          section,
          fit,
          top: getTemplateY(textTop + TEXT_PADDING),
          x: getTemplateX(textLeft),
          theme: getTemplateTextTheme({ ground: colors }),
        }),
      ),
    ],
    cutBlocks: [
      ...(name.isCut ? [CustomCardTextBlock.OPTION_NAME.value] : []),
      ...fit.sections.filter((section) => section.isCut).map((section) => section.block),
    ],
  };
}
