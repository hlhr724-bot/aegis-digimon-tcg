import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { CardKind } from "@aegis/shared/schema/enums";
import { buildChamferedPath } from "@/customCards/face/buildChamferedPath";
import { buildFacePath } from "@/customCards/face/buildFacePath";
import { buildFaceText } from "@/customCards/face/buildFaceText";
import type { CustomCardFaceCommand } from "@/customCards/face/CustomCardFaceCommand";
import { CustomCardFaceCommandKind } from "@/customCards/face/CustomCardFaceCommandKind";
import { customCardFaceMetrics } from "@/customCards/face/customCardFaceMetrics";
import { customCardFacePalette } from "@/customCards/face/customCardFacePalette";
import type { CustomCardFacePalettePair } from "@/customCards/face/CustomCardFacePalettePair";
import { getCenteredBaseline } from "@/customCards/face/getCenteredBaseline";
import { getDisplayFont } from "@/customCards/face/getDisplayFont";

type Params = { facts: CustomCardFacts; palette: CustomCardFacePalettePair };

const COST_PLATE = { width: 136, height: customCardFaceMetrics.costPlateHeight, chamfer: 30, edge: 8 };

export function buildCostPlate({ facts, palette }: Params): CustomCardFaceCommand[] {
  const isDigiEgg = facts.kind === CardKind.DigiEgg;
  if (facts.playCost === undefined && !isDigiEgg) {
    return [];
  }
  const { width, height, chamfer, edge } = COST_PLATE;
  const inner = { width: width - edge, height: height - edge };
  const plate = [
    buildFacePath({
      path: buildChamferedPath({ x: 0, y: 0, width, height, bottomRight: chamfer }),
      fill: palette.first.base,
    }),
    buildFacePath({
      path: buildChamferedPath({ x: 0, y: 0, ...inner, bottomRight: chamfer - edge / 2 }),
      fill: customCardFacePalette.ink,
    }),
  ];
  const x = inner.width / 2;
  const y = inner.height / 2;
  if (isDigiEgg) {
    const egg = `M${x} ${y - 43}C${x + 24} ${y - 43} ${x + 36} ${y - 6} ${x + 36} ${y + 12}A36 32 0 0 1 ${x - 36} ${y + 12}C${x - 36} ${y - 6} ${x - 24} ${y - 43} ${x} ${y - 43}Z`;
    const crack = `M${x - 36} ${y + 8}l14 -11l12 13l12 -14l12 14l11 -13l11 11`;
    return [
      ...plate,
      buildFacePath({ path: egg, fill: customCardFacePalette.onInk }),
      {
        kind: CustomCardFaceCommandKind.PATH.value,
        path: crack,
        stroke: (palette.second ?? palette.first).base,
        strokeWidth: 9,
      },
    ];
  }
  const text = String(facts.playCost);
  const size = text.length > 1 ? 82 : 102;
  return [
    ...plate,
    buildFaceText({
      text,
      x,
      y: getCenteredBaseline({ centerY: y, size }),
      font: getDisplayFont({ size, weight: 900 }),
    }),
  ];
}
