import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { CardKind } from "@aegis/shared/schema/enums";
import { buildSectionTextCommands } from "@/customCards/face/buildSectionTextCommands";
import { buildTemplateColorLayers } from "@/customCards/face/buildTemplateColorLayers";
import { buildTemplateLayer } from "@/customCards/face/buildTemplateLayer";
import type { FaceTextMeasurer } from "@/customCards/face/createFaceTextMeasurer";
import type { CustomCardFaceCommand } from "@/customCards/face/CustomCardFaceCommand";
import type { CustomCardFrameColor } from "@/customCards/face/CustomCardFrameColor";
import { customCardTemplateMetrics } from "@/customCards/face/customCardTemplateMetrics";
import type { CustomCardTemplateShape } from "@/customCards/face/CustomCardTemplateShape";
import { customCardTemplateTextType } from "@/customCards/face/customCardTemplateTextType";
import { CustomCardTextBlock } from "@/customCards/face/CustomCardTextBlock";
import { fitCustomCardSections, type FittedSection } from "@/customCards/face/fitCustomCardSections";
import { getMainEffectText } from "@/customCards/face/getMainEffectText";
import { getTemplateTextTheme } from "@/customCards/face/getTemplateTextTheme";
import { getTemplateX } from "@/customCards/face/getTemplateX";
import { getTemplateY } from "@/customCards/face/getTemplateY";

type Params = {
  facts: CustomCardFacts;
  shape: CustomCardTemplateShape;
  colors: readonly CustomCardFrameColor[];
  minTop: number;
  measure: FaceTextMeasurer;
};
type Result = { top: number; panel: CustomCardFaceCommand[]; text: CustomCardFaceCommand[]; isCut: boolean };
type PanelParams = Pick<Params, "colors"> & { top: number; bottom: number };
type OptionPanelParams = { top: number; hasCost: boolean };

const TEXT_PADDING = 75;
const COMFORTABLE_HEIGHT = 800;
const BOX = { x: 190, width: 2620, topEdge: 41, bottomEdge: 230, height: 825, minHeight: 420 };
const OPTION_IMAGE = { x: 90, y: 70.5, width: 2717, height: 3950 };
const OPTION_PANEL = { top: 0.5396, stretchBottom: 0.7288, bottom: 0.7517 };
const OPTION_TOP = OPTION_IMAGE.y + OPTION_PANEL.top * OPTION_IMAGE.height;

function buildEffectBox({ colors, top, bottom }: PanelParams): CustomCardFaceCommand[] {
  const getLayer = (color: CustomCardFrameColor) => `effect-${color === "white" ? "black" : color}`;
  const topRow = BOX.topEdge / BOX.height;
  const bottomRow = 1 - BOX.bottomEdge / BOX.height;
  const box = { x: BOX.x, width: BOX.width };
  return [
    ...buildTemplateColorLayers({
      colors,
      getLayer,
      box: { ...box, y: top, height: BOX.topEdge },
      rows: { top: 0, bottom: topRow },
    }),
    ...buildTemplateColorLayers({
      colors,
      getLayer,
      box: { ...box, y: top + BOX.topEdge, height: bottom - top - BOX.topEdge - BOX.bottomEdge },
      rows: { top: topRow, bottom: bottomRow },
    }),
    ...buildTemplateColorLayers({
      colors,
      getLayer,
      box: { ...box, y: bottom - BOX.bottomEdge, height: BOX.bottomEdge },
      rows: { top: bottomRow, bottom: 1 },
    }),
  ];
}

function buildOptionPanel({ top, hasCost }: OptionPanelParams): CustomCardFaceCommand[] {
  const layer = `outline-option${hasCost ? "" : "-no-cost"}`;
  const stretchBottomY = OPTION_IMAGE.y + OPTION_PANEL.stretchBottom * OPTION_IMAGE.height;
  const buildRows = (rows: { top: number; bottom: number }, y: number, height: number) =>
    buildTemplateLayer({
      layer,
      box: { ...OPTION_IMAGE, y, height },
      source: { x: 0, y: rows.top, width: 1, height: rows.bottom - rows.top },
    });
  return [
    buildRows({ top: 0, bottom: (top - OPTION_IMAGE.y) / OPTION_IMAGE.height }, OPTION_IMAGE.y, top - OPTION_IMAGE.y),
    buildRows({ top: OPTION_PANEL.top, bottom: OPTION_PANEL.stretchBottom }, top, stretchBottomY - top),
    buildRows(
      { top: OPTION_PANEL.stretchBottom, bottom: OPTION_PANEL.bottom },
      stretchBottomY,
      (OPTION_PANEL.bottom - OPTION_PANEL.stretchBottom) * OPTION_IMAGE.height,
    ),
  ];
}

export function layoutTemplateEffect({ facts, shape, colors, minTop, measure }: Params): Result {
  const { textLeft, textRight, shapes } = customCardTemplateMetrics;
  const { effectBottom, effectTextBottom } = shapes[shape];
  const isOption = facts.kind === CardKind.Option;
  const effectText = getMainEffectText(facts);
  const hasCost = facts.playCost !== undefined;
  if (effectText === "") {
    return {
      top: isOption ? OPTION_TOP : effectBottom,
      panel: isOption ? buildOptionPanel({ top: OPTION_TOP, hasCost }) : [],
      text: [],
      isCut: false,
    };
  }
  const getHeight = (top: number) => getTemplateY(effectTextBottom - top - TEXT_PADDING);
  const fit = fitCustomCardSections({
    sections: [{ block: CustomCardTextBlock.EFFECT.value, text: effectText, fixedHeight: 0 }],
    width: getTemplateX(textRight - textLeft),
    comfortableHeight: Math.min(getTemplateY(COMFORTABLE_HEIGHT), getHeight(minTop)),
    maxHeight: getHeight(minTop),
    measure,
    type: customCardTemplateTextType,
  });
  const section = fit.sections[0] as FittedSection;
  const textHeight = section.height / getTemplateY(1);
  const highestTop = isOption ? OPTION_TOP : effectBottom - BOX.minHeight;
  const top = Math.min(highestTop, effectTextBottom - textHeight - TEXT_PADDING);
  return {
    top,
    panel: isOption ? buildOptionPanel({ top, hasCost }) : buildEffectBox({ colors, top, bottom: effectBottom }),
    text: buildSectionTextCommands({
      section,
      fit,
      top: getTemplateY(top + TEXT_PADDING),
      x: getTemplateX(textLeft),
      theme: getTemplateTextTheme({ ground: isOption ? "light" : "dark" }),
    }),
    isCut: section.isCut,
  };
}
