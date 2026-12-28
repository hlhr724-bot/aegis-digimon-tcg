import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { buildCustomCardBackdropCommands } from "@/customCards/face/buildCustomCardBackdropCommands";
import { buildTemplateCostCircle } from "@/customCards/face/buildTemplateCostCircle";
import { buildTemplateEvoCosts } from "@/customCards/face/buildTemplateEvoCosts";
import { buildTemplateFrame } from "@/customCards/face/buildTemplateFrame";
import { buildTemplateHeader } from "@/customCards/face/buildTemplateHeader";
import type { FaceTextMeasurer } from "@/customCards/face/createFaceTextMeasurer";
import type { CustomCardFaceCommand } from "@/customCards/face/CustomCardFaceCommand";
import { CustomCardFaceCommandKind } from "@/customCards/face/CustomCardFaceCommandKind";
import type { CustomCardFacePalettePair } from "@/customCards/face/CustomCardFacePalettePair";
import { customCardTemplateMetrics } from "@/customCards/face/customCardTemplateMetrics";
import { CustomCardTemplateShape } from "@/customCards/face/CustomCardTemplateShape";
import { CustomCardTextBlock } from "@/customCards/face/CustomCardTextBlock";
import { getCustomCardFrameColors } from "@/customCards/face/getCustomCardFrameColors";
import { getCustomCardTemplateShape } from "@/customCards/face/getCustomCardTemplateShape";
import { getEvoCostsMinHeight } from "@/customCards/face/getEvoCostsMinHeight";
import { getTemplateBox } from "@/customCards/face/getTemplateBox";
import { groupEvoCosts } from "@/customCards/face/groupEvoCosts";
import { layoutTemplateEffect } from "@/customCards/face/layoutTemplateEffect";
import { layoutTemplateFoot } from "@/customCards/face/layoutTemplateFoot";
import { layoutTemplateNameBand } from "@/customCards/face/layoutTemplateNameBand";
import { layoutTemplateOptionBox } from "@/customCards/face/layoutTemplateOptionBox";
import { layoutTemplateTraits } from "@/customCards/face/layoutTemplateTraits";

type Params = {
  facts: CustomCardFacts;
  displayId: string;
  isArtShown: boolean;
  setName: string;
  glyphColors: { top: string; bottom: string };
  palette: CustomCardFacePalettePair;
  mark: readonly CustomCardFaceCommand[];
  measure: FaceTextMeasurer;
};
type Result = { commands: CustomCardFaceCommand[]; overflows: CustomCardTextBlock[] };

const WINDOW = { left: 165, right: 2805, top: 145 };
const EVO_GAP = 20;

export function layoutTemplateCardFace({
  facts,
  displayId,
  isArtShown,
  setName,
  glyphColors,
  palette,
  mark,
  measure,
}: Params): Result {
  const { evoTop, shapes } = customCardTemplateMetrics;
  const shape = getCustomCardTemplateShape(facts);
  const colors = getCustomCardFrameColors(facts.colors);
  const optionColors = getCustomCardFrameColors(facts.optionColors ?? []);
  const evoCount = groupEvoCosts(facts.evoCosts).length;
  const minTop = evoTop + getEvoCostsMinHeight(evoCount) + EVO_GAP;
  const effect = layoutTemplateEffect({ facts, shape, colors, minTop, measure });
  const name = layoutTemplateNameBand({ facts, displayId, shape, colors, measure });
  const traits = layoutTemplateTraits({ facts, shape, colors, measure });
  const foot =
    shape === CustomCardTemplateShape.DUAL.value
      ? layoutTemplateOptionBox({ facts, colors: optionColors, measure })
      : layoutTemplateFoot({ facts, shape, colors, setName, glyphColors, measure });
  const artSlot = getTemplateBox({
    x: WINDOW.left,
    y: WINDOW.top,
    width: WINDOW.right - WINDOW.left,
    height: shapes[shape].windowBottom - WINDOW.top,
  });
  return {
    commands: [
      ...buildCustomCardBackdropCommands({ setName, displayId, glyphColors, ...palette, ...artSlot }),
      ...(isArtShown ? [{ kind: CustomCardFaceCommandKind.IMAGE.value, ...artSlot }] : []),
      ...effect.panel,
      ...buildTemplateFrame({ facts, shape, colors, optionColors }),
      ...effect.text,
      ...foot.commands,
      ...name.commands,
      ...traits.commands,
      ...buildTemplateEvoCosts({ evoCosts: facts.evoCosts, bottom: effect.top - EVO_GAP }),
      ...buildTemplateCostCircle({ facts, shape, colors }),
      ...buildTemplateHeader({ facts, shape, colors }),
      ...mark,
    ],
    overflows: [
      ...(name.isCut ? [CustomCardTextBlock.NAME.value] : []),
      ...(traits.isCut ? [CustomCardTextBlock.TRAITS.value] : []),
      ...(effect.isCut ? [CustomCardTextBlock.EFFECT.value] : []),
      ...foot.cutBlocks,
    ],
  };
}
