import { CustomCardArtMode } from "@aegis/shared/customCards/CustomCardArtMode";
import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { formatCustomCardDisplayId } from "@aegis/shared/customCards/formatCustomCardDisplayId";
import { paletteFor, palettePairFor } from "@/design/theme";
import { buildChamferedPath } from "@/customCards/face/buildChamferedPath";
import { buildCostPlate } from "@/customCards/face/buildCostPlate";
import { buildCustomCardBackdropCommands } from "@/customCards/face/buildCustomCardBackdropCommands";
import { buildCustomCardMarkCommands } from "@/customCards/face/buildCustomCardMarkCommands";
import { buildEffectPanel } from "@/customCards/face/buildEffectPanel";
import { buildEvoCostCommands } from "@/customCards/face/buildEvoCostCommands";
import { buildFaceFrame } from "@/customCards/face/buildFaceFrame";
import { buildFacePath } from "@/customCards/face/buildFacePath";
import { buildFaceText } from "@/customCards/face/buildFaceText";
import { buildFootPanel } from "@/customCards/face/buildFootPanel";
import { buildNameBand } from "@/customCards/face/buildNameBand";
import { buildPowerPlate } from "@/customCards/face/buildPowerPlate";
import { createFaceTextMeasurer } from "@/customCards/face/createFaceTextMeasurer";
import type { CustomCardFaceCommand } from "@/customCards/face/CustomCardFaceCommand";
import { CustomCardFaceCommandKind } from "@/customCards/face/CustomCardFaceCommandKind";
import { customCardFaceFonts } from "@/customCards/face/customCardFaceFonts";
import type { CustomCardFaceInput } from "@/customCards/face/CustomCardFaceInput";
import { customCardFaceMetrics } from "@/customCards/face/customCardFaceMetrics";
import { customCardFacePalette } from "@/customCards/face/customCardFacePalette";
import type { CustomCardFaceColors } from "@/customCards/face/CustomCardFaceColors";
import { CustomCardTextBlock } from "@/customCards/face/CustomCardTextBlock";
import { fitCustomCardSections, type CustomCardSection } from "@/customCards/face/fitCustomCardSections";
import { getAceOverflowReminder } from "@/customCards/face/getAceOverflowReminder";
import { getCenteredBaseline } from "@/customCards/face/getCenteredBaseline";
import { getPrintedFacts } from "@/customCards/face/getPrintedFacts";
import { layoutTemplateCardFace } from "@/customCards/face/layoutTemplateCardFace";
import { layoutTraitsRow } from "@/customCards/face/layoutTraitsRow";
import type { MeasureText } from "@/customCards/face/MeasureText";
import { mixHexColors } from "@/customCards/face/mixHexColors";

type Params = CustomCardFaceInput & { measureText: MeasureText; hasTemplateFrame?: boolean };

export type CustomCardFaceLayout = {
  effectTop?: number;
  commands: CustomCardFaceCommand[];
  overflows: CustomCardTextBlock[];
};

const EMPTY_FOOT_HEIGHT = 12;
const ART_BOTTOM_COMFORTABLE = 590;
const ART_BOTTOM_MIN = 384;
const EVO_COST_GAP = 14;
const GLYPH_WHITE_SHARE = 0.42;
const ID_PLATE = { width: 152, height: 44, chamfer: 16, fontSize: 23 };

function getSections(facts: CustomCardFacts): CustomCardSection[] {
  const { effectText, inheritedEffectText, securityEffectText, optionName, optionEffectText, overflowMemory } = facts;
  const { linkDp, linkRequirementText, linkEffectText } = facts;
  const overflowText =
    overflowMemory === undefined
      ? undefined
      : `＜Overflow -${overflowMemory}＞ ${getAceOverflowReminder({ overflowMemory }).join(" ")}`;
  const { effectPadding, footPadding, footLabelHeight } = customCardFaceMetrics;
  const effectHeight = effectPadding.top + effectPadding.bottom;
  const footHeight = footPadding.top + footLabelHeight + footPadding.bottom;
  const sections: CustomCardSection[] = [
    {
      block: CustomCardTextBlock.EFFECT.value,
      text: [overflowText, effectText].filter(Boolean).join("\n"),
      fixedHeight: effectHeight,
    },
    { block: CustomCardTextBlock.INHERITED_EFFECT.value, text: inheritedEffectText ?? "", fixedHeight: footHeight },
    { block: CustomCardTextBlock.SECURITY_EFFECT.value, text: securityEffectText ?? "", fixedHeight: footHeight },
    {
      block: CustomCardTextBlock.OPTION_EFFECT.value,
      text: [optionName, optionEffectText].filter(Boolean).join("\n"),
      fixedHeight: footHeight,
    },
    {
      block: CustomCardTextBlock.LINK_EFFECT.value,
      text:
        linkDp === undefined ? "" : [`+${linkDp} DP`, linkRequirementText, linkEffectText].filter(Boolean).join("\n"),
      fixedHeight: footHeight,
    },
  ];
  return sections.filter((section) => section.text.trim() !== "");
}

function buildIdPlate(displayId: string): CustomCardFaceCommand[] {
  const { width, height, chamfer, fontSize } = ID_PLATE;
  const x = customCardFaceMetrics.width - width;
  const y = customCardFaceMetrics.height - height;
  return [
    buildFacePath({
      path: buildChamferedPath({ x, y, width, height, topLeft: chamfer }),
      fill: customCardFacePalette.ink,
    }),
    buildFaceText({
      text: displayId,
      x: x + width / 2,
      y: getCenteredBaseline({ centerY: y + height / 2, size: fontSize }),
      font: { family: customCardFaceFonts.mono, size: fontSize, weight: 600 },
    }),
  ];
}

export function layoutCustomCardFace({
  facts: authorFacts,
  setName,
  setCode,
  cardNumber,
  artMode,
  measureText,
  hasTemplateFrame = false,
}: Params): CustomCardFaceLayout {
  const { width, height, frame, innerWidth, innerBottom, nameBandHeight, panelPaddingX, effectChamfer } =
    customCardFaceMetrics;
  const facts = getPrintedFacts(authorFacts);
  const measure = createFaceTextMeasurer(measureText);
  const { from, to, split } = palettePairFor(facts.colors);
  const palette: CustomCardFaceColors = {
    first: from,
    second: split ? to : undefined,
    third: facts.colors[2] && paletteFor(facts.colors.slice(2)),
  };
  const glyphColors = {
    top: mixHexColors({ from: from.base, to: "#ffffff", share: GLYPH_WHITE_SHARE }),
    bottom: mixHexColors({ from: to.base, to: "#ffffff", share: GLYPH_WHITE_SHARE }),
  };
  const displayId = formatCustomCardDisplayId({ setCode, cardNumber });
  const mark = buildCustomCardMarkCommands({ creatorName: facts.creatorName, measure });
  const backdrop = { setName, displayId, glyphColors, ...palette };

  if (artMode === CustomCardArtMode.FULL.value) {
    const slot = { x: 0, y: 0, width, height };
    return {
      commands: [
        ...buildCustomCardBackdropCommands({ ...backdrop, ...slot }),
        { kind: CustomCardFaceCommandKind.IMAGE.value, ...slot },
        ...buildIdPlate(displayId),
        ...mark,
      ],
      overflows: [],
    };
  }

  if (hasTemplateFrame) {
    return layoutTemplateCardFace({
      facts,
      displayId,
      isArtShown: artMode === CustomCardArtMode.FRAMED.value,
      setName,
      glyphColors,
      palette,
      mark,
      measure,
    });
  }

  const traits = layoutTraitsRow({ facts, displayId, measure });
  const sections = getSections(facts);
  const hasFoot = sections.some((section) => section.block !== CustomCardTextBlock.EFFECT.value);
  const fixedHeight = nameBandHeight + traits.height + (hasFoot ? 0 : EMPTY_FOOT_HEIGHT);
  const fit = fitCustomCardSections({
    sections,
    width: innerWidth - 2 * panelPaddingX,
    comfortableHeight: innerBottom - ART_BOTTOM_COMFORTABLE - fixedHeight,
    maxHeight: innerBottom - ART_BOTTOM_MIN - fixedHeight,
    measure,
  });
  const effect = fit.sections.find((section) => section.block === CustomCardTextBlock.EFFECT.value);
  const footSections = fit.sections.filter((section) => section !== effect);
  const footHeight = hasFoot ? footSections.reduce((total, section) => total + section.height, 0) : EMPTY_FOOT_HEIGHT;
  const footTop = innerBottom - footHeight;
  const traitsTop = footTop - traits.height;
  const nameTop = traitsTop - nameBandHeight;
  const artBottom = nameTop - (effect?.height ?? 0);
  const artSlot = {
    x: frame,
    y: frame,
    width: innerWidth,
    height: artBottom - frame + (effect ? effectChamfer : 0),
  };
  const name = buildNameBand({ facts, palette, measure, top: nameTop });

  const commands: CustomCardFaceCommand[] = [
    ...buildCustomCardBackdropCommands({ ...backdrop, ...artSlot }),
    ...(artMode === CustomCardArtMode.FRAMED.value
      ? [{ kind: CustomCardFaceCommandKind.IMAGE.value, ...artSlot }]
      : []),
    ...(effect ? buildEffectPanel({ section: effect, fit, top: artBottom }) : []),
    ...name.commands,
    ...traits.build(traitsTop),
    ...buildFootPanel({ sections: footSections, fit, palette, top: footTop, height: footHeight }),
    ...buildFaceFrame(palette),
    ...buildEvoCostCommands({
      evoCosts: facts.evoCosts,
      top: customCardFaceMetrics.costPlateHeight + EVO_COST_GAP,
      bottom: artBottom,
    }),
    ...buildCostPlate({ facts, palette }),
    ...buildPowerPlate({ facts, palette, measure }),
    ...mark,
  ];
  const overflows: CustomCardTextBlock[] = [
    ...(name.isCut ? [CustomCardTextBlock.NAME.value] : []),
    ...(traits.isCut ? [CustomCardTextBlock.TRAITS.value] : []),
    ...fit.sections.filter((section) => section.isCut).map((section) => section.block),
  ];
  return { commands, overflows };
}
