import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { buildCustomCardBackdropCommands } from "@/customCards/face/buildCustomCardBackdropCommands";
import { buildTemplateCostCircle } from "@/customCards/face/buildTemplateCostCircle";
import { buildTemplateEvoCosts } from "@/customCards/face/buildTemplateEvoCosts";
import { buildTemplateFrame } from "@/customCards/face/buildTemplateFrame";
import { buildTemplateSetEmblem } from "@/customCards/face/buildTemplateSetEmblem";
import { getCardFootLayout } from "@/customCards/face/getCardFootLayout";
import { buildTemplateHeader } from "@/customCards/face/buildTemplateHeader";
import type { FaceTextMeasurer } from "@/customCards/face/createFaceTextMeasurer";
import type { CustomCardFaceCommand } from "@/customCards/face/CustomCardFaceCommand";
import { CustomCardFaceCommandKind } from "@/customCards/face/CustomCardFaceCommandKind";
import type { CustomCardFaceColors } from "@/customCards/face/CustomCardFaceColors";
import type { CustomCardFrameColor } from "@/customCards/face/CustomCardFrameColor";
import { customCardEvoRingMetrics } from "@/customCards/face/customCardEvoRingMetrics";
import { customCardTemplateMetrics } from "@/customCards/face/customCardTemplateMetrics";
import { CustomCardTemplateShape } from "@/customCards/face/CustomCardTemplateShape";
import { CustomCardTextBlock } from "@/customCards/face/CustomCardTextBlock";
import { getCustomCardFrameColors } from "@/customCards/face/getCustomCardFrameColors";
import { getCustomCardTemplateShape } from "@/customCards/face/getCustomCardTemplateShape";
import { getEvoCostsMinHeight } from "@/customCards/face/getEvoCostsMinHeight";
import { getEvoRingLayout } from "@/customCards/face/getEvoRingLayout";
import { getTemplateBox } from "@/customCards/face/getTemplateBox";
import { groupEvoCosts } from "@/customCards/face/groupEvoCosts";
import { layoutTemplateAceFoot } from "@/customCards/face/layoutTemplateAceFoot";
import { layoutTemplateEffect } from "@/customCards/face/layoutTemplateEffect";
import { layoutTemplateFoot } from "@/customCards/face/layoutTemplateFoot";
import { layoutTemplateLinkBox } from "@/customCards/face/layoutTemplateLinkBox";
import { layoutTemplateNameBand } from "@/customCards/face/layoutTemplateNameBand";
import { layoutTemplateOptionBox } from "@/customCards/face/layoutTemplateOptionBox";
import { layoutTemplateTraits } from "@/customCards/face/layoutTemplateTraits";

type Params = {
  facts: CustomCardFacts;
  displayId: string;
  isArtShown: boolean;
  setName: string;
  glyphColors: { top: string; bottom: string };
  palette: CustomCardFaceColors;
  mark: readonly CustomCardFaceCommand[];
  measure: FaceTextMeasurer;
};
type Result = { effectTop: number; commands: CustomCardFaceCommand[]; overflows: CustomCardTextBlock[] };
type FootParams = Pick<Params, "facts" | "measure"> & {
  shape: CustomCardTemplateShape;
  colors: readonly CustomCardFrameColor[];
  optionColors: readonly CustomCardFrameColor[];
};

const WINDOW = { left: 165, right: 2805, top: 145 };

function layoutFoot({ optionColors, ...params }: FootParams) {
  const { facts, shape, measure } = params;
  if (shape === CustomCardTemplateShape.DUAL.value) {
    return layoutTemplateOptionBox({ facts, colors: optionColors, measure });
  }
  if (shape === CustomCardTemplateShape.ACE.value && facts.overflowMemory !== undefined) {
    return layoutTemplateAceFoot({ ...params, overflowMemory: facts.overflowMemory });
  }
  if (facts.linkDp !== undefined) {
    return layoutTemplateLinkBox({ ...params, linkDp: facts.linkDp });
  }
  return layoutTemplateFoot(params);
}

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
  const groups = groupEvoCosts(facts.evoCosts);
  const minTop = evoTop + getEvoCostsMinHeight(groups.length) + customCardEvoRingMetrics.effectGap;
  const effect = layoutTemplateEffect({ facts, shape, colors, minTop, measure });
  const name = layoutTemplateNameBand({ facts, displayId, shape, colors, measure });
  const traits = layoutTemplateTraits({ facts, shape, colors, measure });
  const foot = layoutFoot({ facts, shape, colors, optionColors, measure });
  const { inheritedBox } = getCardFootLayout(facts);
  const inheritedArt = inheritedBox
    ? buildTemplateSetEmblem({ box: inheritedBox, setName, glyphColors, isArtShown })
    : [];
  const artSlot = getTemplateBox({
    x: WINDOW.left,
    y: WINDOW.top,
    width: WINDOW.right - WINDOW.left,
    height: shapes[shape].windowBottom - WINDOW.top,
  });
  return {
    effectTop: effect.top / customCardTemplateMetrics.height,
    commands: [
      ...buildCustomCardBackdropCommands({ setName, displayId, glyphColors, ...palette, ...artSlot }),
      ...(isArtShown ? [{ kind: CustomCardFaceCommandKind.IMAGE.value, ...artSlot }] : []),
      ...effect.panel,
      ...buildTemplateFrame({ facts, shape, colors, optionColors }),
      ...effect.text,
      ...foot.commands,
      ...inheritedArt,
      ...name.commands,
      ...traits.commands,
      ...buildTemplateEvoCosts(getEvoRingLayout({ groups, effectTop: effect.top })),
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
