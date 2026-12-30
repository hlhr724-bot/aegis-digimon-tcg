import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { buildChamferedPath } from "@/customCards/face/buildChamferedPath";
import { buildFacePath } from "@/customCards/face/buildFacePath";
import { buildFaceText } from "@/customCards/face/buildFaceText";
import { buildSectionTextCommands } from "@/customCards/face/buildSectionTextCommands";
import { buildTemplatePart } from "@/customCards/face/buildTemplatePart";
import { buildTemplateTintedPart } from "@/customCards/face/buildTemplateTintedPart";
import type { CustomCardTextTheme } from "@/customCards/face/buildTextLineCommands";
import type { FaceTextMeasurer } from "@/customCards/face/createFaceTextMeasurer";
import type { CustomCardFaceCommand, FaceBox } from "@/customCards/face/CustomCardFaceCommand";
import { CustomCardFaceCommandKind } from "@/customCards/face/CustomCardFaceCommandKind";
import type { CustomCardFrameColor } from "@/customCards/face/CustomCardFrameColor";
import { customCardTemplateMetrics } from "@/customCards/face/customCardTemplateMetrics";
import type { CustomCardTemplateShape } from "@/customCards/face/CustomCardTemplateShape";
import { customCardTemplateTextType } from "@/customCards/face/customCardTemplateTextType";
import { CustomCardTextBlock } from "@/customCards/face/CustomCardTextBlock";
import { CustomCardTextTone } from "@/customCards/face/CustomCardTextTone";
import { fitCustomCardSections } from "@/customCards/face/fitCustomCardSections";
import { getTemplateBox } from "@/customCards/face/getTemplateBox";
import { getTemplateFont } from "@/customCards/face/getTemplateFont";
import { getTemplateTextTheme } from "@/customCards/face/getTemplateTextTheme";
import { getTemplateX } from "@/customCards/face/getTemplateX";
import { getTemplateY } from "@/customCards/face/getTemplateY";

type Params = {
  facts: CustomCardFacts;
  linkDp: number;
  shape: CustomCardTemplateShape;
  colors: readonly CustomCardFrameColor[];
  measure: FaceTextMeasurer;
};
type Result = { commands: CustomCardFaceCommand[]; cutBlocks: CustomCardTextBlock[] };
type PlateParams = Pick<Params, "linkDp" | "colors"> & { top: number; height: number };
type TextParams = {
  text: string;
  box: FaceBox;
  sizeMax: number;
  theme: CustomCardTextTheme;
  measure: FaceTextMeasurer;
};

const { bandLeft, bandWidth, shapes } = customCardTemplateMetrics;
const CORNER = 12;
const OUTLINE_WIDTH = 2;
const TEXT_LEFT = 220;
const TEXT_PADDING = 14;
const STRIP_HEIGHT = 185;
const STRIP_SIZE_MAX = 16;
const EFFECT_SIZE_MAX = 22;
const PLATE = { left: 2530, inset: 25 };
const ARROW = { left: 2553, right: 2646, tipHeight: 32, gap: 34 };
const LABEL = { x: 2576, size: 19 };
const DP = { x: 2666, size: 24 };
const DP_LABEL = { x: 2744, size: 9, top: 55 };
const REMINDER =
  "(Plug this card from the hand or battle area sideways into the specified Digimon in the battle area.)";
const STRIP_THEME: CustomCardTextTheme = {
  text: "#ffffff",
  reminder: "#ffffff",
  tags: { [CustomCardTextTone.TIMING.value]: { fill: "#0b7f63", text: "#ffffff" } },
};

function layoutText({ text, box, sizeMax, theme, measure }: TextParams) {
  const { x, y, width, height } = getTemplateBox(box);
  const fit = fitCustomCardSections({
    sections: text.trim() === "" ? [] : [{ block: CustomCardTextBlock.LINK_EFFECT.value, text, fixedHeight: 0 }],
    width,
    comfortableHeight: height,
    maxHeight: height,
    measure,
    type: { ...customCardTemplateTextType, sizeMax },
  });
  return {
    commands: fit.sections.flatMap((section) => buildSectionTextCommands({ section, fit, top: y, x, theme })),
    isCut: fit.sections.some((section) => section.isCut),
  };
}

function buildArrowPath({ top, bottom }: { top: number; bottom: number }): string {
  const { left, right, tipHeight } = ARROW;
  const points = [
    [left, top + tipHeight],
    [(left + right) / 2, top],
    [right, top + tipHeight],
    [right, bottom],
    ...(bottom === top + tipHeight ? [] : [[left, bottom]]),
  ] as const;
  return `M${points.map(([x = 0, y = 0]) => `${getTemplateX(x)} ${getTemplateY(y)}`).join("L")}`;
}

function buildPlate({ linkDp, colors, top, height }: PlateParams): CustomCardFaceCommand[] {
  const isInverted = colors.at(-1) === "black";
  const ground = isInverted ? "#ffffff" : "#000000";
  const ink = isInverted ? "#000000" : "#ffffff";
  const tip = top + PLATE.inset;
  const centerY = getTemplateY(top + height / 2);
  return [
    buildTemplatePart({
      box: { x: PLATE.left, y: top, width: bandLeft + bandWidth - PLATE.left, height },
      fill: ground,
      corners: { topRight: CORNER, bottomRight: CORNER },
    }),
    {
      kind: CustomCardFaceCommandKind.PATH.value,
      path: buildArrowPath({ top: tip, bottom: tip + ARROW.tipHeight }),
      stroke: ink,
      strokeWidth: OUTLINE_WIDTH,
    },
    buildFacePath({
      path: `${buildArrowPath({ top: tip + ARROW.gap, bottom: top + height - PLATE.inset })}Z`,
      fill: ink,
    }),
    buildFaceText({
      text: "LINK",
      x: getTemplateX(LABEL.x),
      y: getTemplateY(top + (height + ARROW.gap + ARROW.tipHeight) / 2),
      font: getTemplateFont({ family: "text", size: LABEL.size }),
      fill: ground,
      isSideways: true,
    }),
    buildFaceText({
      text: `+${linkDp}`,
      x: getTemplateX(DP.x),
      y: centerY,
      font: getTemplateFont({ family: "numbers", size: DP.size }),
      fill: ink,
      isSideways: true,
    }),
    buildFaceText({
      text: "DP",
      x: getTemplateX(DP_LABEL.x),
      y: getTemplateY(top + DP_LABEL.top),
      font: getTemplateFont({ family: "text", size: DP_LABEL.size }),
      align: "left",
      fill: ink,
      isSideways: true,
    }),
  ];
}

export function layoutTemplateLinkBox({ facts, linkDp, shape, colors, measure }: Params): Result {
  const { linkRequirementText = "", linkEffectText = "" } = facts;
  const { footTop: top, footHeight: height } = shapes[shape];
  const textWidth = PLATE.left - TEXT_LEFT - TEXT_PADDING;
  const strip = {
    ...getTemplateBox({ x: bandLeft, y: top, width: PLATE.left - bandLeft, height: STRIP_HEIGHT }),
    topLeft: CORNER,
  };
  const stripText = {
    box: { x: TEXT_LEFT, y: top + TEXT_PADDING, width: textWidth, height: STRIP_HEIGHT - 2 * TEXT_PADDING },
    sizeMax: STRIP_SIZE_MAX,
    theme: STRIP_THEME,
    measure,
  };
  const requirementWithReminder = layoutText({ ...stripText, text: `${linkRequirementText} ${REMINDER}` });
  const requirement = requirementWithReminder.isCut
    ? layoutText({ ...stripText, text: linkRequirementText })
    : requirementWithReminder;
  const effect = layoutText({
    text: linkEffectText,
    box: {
      x: TEXT_LEFT,
      y: top + STRIP_HEIGHT + TEXT_PADDING,
      width: textWidth,
      height: height - STRIP_HEIGHT - 2 * TEXT_PADDING,
    },
    sizeMax: EFFECT_SIZE_MAX,
    theme: getTemplateTextTheme({ ground: colors }),
    measure,
  });
  return {
    commands: [
      ...buildTemplateTintedPart({
        box: { x: bandLeft, y: top, width: bandWidth, height },
        colors,
        corners: { topLeft: CORNER, topRight: CORNER, bottomRight: CORNER, bottomLeft: CORNER },
      }),
      {
        kind: CustomCardFaceCommandKind.PATH.value,
        path: buildChamferedPath(strip),
        fill: {
          line: [0, strip.y, 0, strip.y + strip.height],
          stops: [
            [0, "rgba(0,0,0,0.92)"],
            [1, "rgba(0,0,0,0.66)"],
          ],
        },
        stroke: "#ffffff",
        strokeWidth: OUTLINE_WIDTH,
      },
      ...buildPlate({ linkDp, colors, top, height }),
      ...requirement.commands,
      ...effect.commands,
    ],
    cutBlocks: effect.isCut ? [CustomCardTextBlock.LINK_EFFECT.value] : [],
  };
}
