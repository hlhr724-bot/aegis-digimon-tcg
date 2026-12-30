import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { CardKind } from "@aegis/shared/schema/enums";
import { buildChamferedPath } from "@/customCards/face/buildChamferedPath";
import { buildFacePath } from "@/customCards/face/buildFacePath";
import { buildFaceText } from "@/customCards/face/buildFaceText";
import { buildTemplateColorLayers } from "@/customCards/face/buildTemplateColorLayers";
import { buildTemplateLayer } from "@/customCards/face/buildTemplateLayer";
import type { FaceTextMeasurer } from "@/customCards/face/createFaceTextMeasurer";
import type { CustomCardFaceCommand } from "@/customCards/face/CustomCardFaceCommand";
import { customCardFacePalette } from "@/customCards/face/customCardFacePalette";
import type { CustomCardFrameColor } from "@/customCards/face/CustomCardFrameColor";
import { customCardTemplateMetrics } from "@/customCards/face/customCardTemplateMetrics";
import { CustomCardTemplateShape } from "@/customCards/face/CustomCardTemplateShape";
import { getCenteredBaseline } from "@/customCards/face/getCenteredBaseline";
import { getTemplateFont } from "@/customCards/face/getTemplateFont";
import { getTemplateInk } from "@/customCards/face/getTemplateInk";
import { getTemplateX } from "@/customCards/face/getTemplateX";
import { getTemplateY } from "@/customCards/face/getTemplateY";
import { layoutTemplateName } from "@/customCards/face/layoutTemplateName";

type Params = {
  facts: CustomCardFacts;
  displayId: string;
  shape: CustomCardTemplateShape;
  colors: readonly CustomCardFrameColor[];
  measure: FaceTextMeasurer;
};
type Result = { commands: CustomCardFaceCommand[]; isCut: boolean };

const NAME = { centerX: 1480, width: 1640, sizes: { max: 48, twoLineMax: 25, min: 18 } };
const ACE_LOGO = { width: 364, height: 188, gap: 10, lift: 103 };
const LEVEL = { labelX: 235, numberX: 560, baseline: 3440, labelSize: 36, numberSize: 58 };
const ID = { right: 2745, size: 24, rarityRight: 2738, raritySize: 17, rarityPadding: 7, rarityHeight: 22 };

export function layoutTemplateNameBand({ facts, displayId, shape, colors, measure }: Params): Result {
  const { bandLeft, bandWidth, shapes } = customCardTemplateMetrics;
  const { bandTop, bandHeight, bandCenterY } = shapes[shape];
  const hasLevelBlock = facts.kind === CardKind.Digimon || facts.kind === CardKind.DigiEgg;
  const centerY = getTemplateY(bandCenterY);
  const isAce = shape === CustomCardTemplateShape.ACE.value;
  const nameCenterX = isAce ? NAME.centerX - ACE_LOGO.width / 2 : NAME.centerX;
  const name = layoutTemplateName({
    name: facts.name,
    ...NAME,
    centerX: nameCenterX,
    centerY: bandCenterY,
    width: isAce ? NAME.width - ACE_LOGO.width : NAME.width,
    colors,
    measure,
  });
  const aceLogo = isAce
    ? [
        buildTemplateLayer({
          layer: "ace-logo",
          box: {
            x: nameCenterX + name.width / 2 + ACE_LOGO.gap,
            y: bandCenterY - ACE_LOGO.lift,
            width: ACE_LOGO.width,
            height: ACE_LOGO.height,
          },
        }),
      ]
    : [];
  const levelInk = colors[0] === "black" ? customCardFacePalette.ink : "#ffffff";
  const levelBaseline = getTemplateY(bandCenterY + LEVEL.baseline - shapes.digimon.bandCenterY);
  const level = !hasLevelBlock
    ? []
    : [
        buildFaceText({
          text: "Lv.",
          x: getTemplateX(LEVEL.labelX),
          y: levelBaseline,
          font: getTemplateFont({ family: "numbers", size: LEVEL.labelSize }),
          align: "left",
          fill: levelInk,
        }),
        buildFaceText({
          text: String(facts.level ?? "-"),
          x: getTemplateX(LEVEL.numberX),
          y: levelBaseline,
          font: getTemplateFont({ family: "numbers", size: LEVEL.numberSize }),
          align: "right",
          fill: levelInk,
        }),
      ];
  const idColors = colors.slice(-1);
  const idInk = getTemplateInk(idColors);
  const rarityFont = getTemplateFont({ family: "numbers", size: ID.raritySize });
  const { rarity } = facts;
  const rarityWidth = rarity ? measure({ text: rarity, font: rarityFont }) + 2 * ID.rarityPadding : 0;
  const rarityRight = getTemplateX(ID.rarityRight);
  const rarityCenterY = centerY + 14;
  const rarityCommands = rarity
    ? [
        buildFacePath({
          path: buildChamferedPath({
            x: rarityRight - rarityWidth,
            y: rarityCenterY - ID.rarityHeight / 2,
            width: rarityWidth,
            height: ID.rarityHeight,
            topLeft: 4,
            bottomRight: 4,
          }),
          fill: idInk.fill,
        }),
        buildFaceText({
          text: rarity,
          x: rarityRight - rarityWidth / 2,
          y: getCenteredBaseline({ centerY: rarityCenterY, size: ID.raritySize }),
          font: rarityFont,
          fill: idInk.fill === "#ffffff" ? customCardFacePalette.ink : "#ffffff",
        }),
      ]
    : [];
  return {
    commands: [
      ...buildTemplateColorLayers({
        colors,
        getLayer: (color) => `${hasLevelBlock ? "name-level" : "name"}-${color}`,
        box: { x: bandLeft, y: bandTop, width: bandWidth, height: bandHeight },
      }),
      ...level,
      ...name.commands,
      ...aceLogo,
      buildFaceText({
        text: displayId,
        x: getTemplateX(ID.right),
        y: getCenteredBaseline({ centerY: rarity ? centerY - 11 : centerY, size: ID.size }),
        font: getTemplateFont({ family: "numbers", size: ID.size }),
        align: "right",
        fill: idInk.fill,
      }),
      ...rarityCommands,
    ],
    isCut: name.isCut,
  };
}
