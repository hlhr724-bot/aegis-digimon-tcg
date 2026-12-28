import type { EvoCost } from "@aegis/shared/cards/types";
import { buildFaceText } from "@/customCards/face/buildFaceText";
import { buildTemplateLayer } from "@/customCards/face/buildTemplateLayer";
import type { CustomCardFaceCommand, FaceBox } from "@/customCards/face/CustomCardFaceCommand";
import { customCardEvoRingMetrics } from "@/customCards/face/customCardEvoRingMetrics";
import { customCardTemplateMetrics } from "@/customCards/face/customCardTemplateMetrics";
import { getCenteredBaseline } from "@/customCards/face/getCenteredBaseline";
import { getCustomCardFrameColors } from "@/customCards/face/getCustomCardFrameColors";
import { getEvoCostsScale } from "@/customCards/face/getEvoCostsScale";
import { getTemplateBox } from "@/customCards/face/getTemplateBox";
import { getTemplateFont } from "@/customCards/face/getTemplateFont";
import { getTemplateInk } from "@/customCards/face/getTemplateInk";
import { getTemplateY } from "@/customCards/face/getTemplateY";
import { groupEvoCosts, type EvoCostGroup } from "@/customCards/face/groupEvoCosts";

type Params = { evoCosts: readonly EvoCost[]; bottom: number };
type GroupParams = { group: EvoCostGroup; index: number; scale: number };
type SectorParams = { disc: FaceBox; index: number; count: number };

const CENTER_X = 339;
const DISC = { x: 115, y: 108, size: 272 };
const LEVEL = { centerY: 178, size: 66 };
const COST = { centerY: 282, size: 158 };
const TEXT_CENTER_X = 251;
const FIRST_SECTOR_ANGLE = (-3 * Math.PI) / 4;

function buildSectorPath({ disc, index, count }: SectorParams): string {
  const { x, y, width, height } = getTemplateBox(disc);
  const centerX = x + width / 2;
  const centerY = y + height / 2;
  const getPoint = (step: number) => {
    const angle = FIRST_SECTOR_ANGLE + (step * 2 * Math.PI) / count;
    return `${centerX + Math.cos(angle) * width} ${centerY + Math.sin(angle) * width}`;
  };
  return `M${centerX} ${centerY}L${getPoint(index)}A${width} ${width} 0 0 1 ${getPoint(index + 1)}Z`;
}

function buildGroup({ group, index, scale }: GroupParams): CustomCardFaceCommand[] {
  const colors = getCustomCardFrameColors(group.colors);
  const top = customCardTemplateMetrics.evoTop + index * customCardEvoRingMetrics.step * scale;
  const place = (x: number, y: number, size: number): FaceBox => ({
    x: CENTER_X + (x - customCardEvoRingMetrics.centerX) * scale,
    y: top + y * scale,
    width: size * scale,
    height: size * scale,
  });
  const ring = place(0, 0, customCardEvoRingMetrics.size);
  const disc = place(DISC.x, DISC.y, DISC.size);
  const ink = getTemplateInk(colors);
  const buildText = (text: string, { centerY, size: templateSize }: { centerY: number; size: number }) => {
    const size = getTemplateY(templateSize * scale);
    const center = getTemplateBox(place(TEXT_CENTER_X, centerY, 0));
    return buildFaceText({
      text,
      x: center.x,
      y: getCenteredBaseline({ centerY: center.y, size }),
      font: getTemplateFont({ family: "numbers", size }),
      ...ink,
      ...(ink.stroke ? { strokeWidth: size * 0.16 } : {}),
    });
  };
  return [
    ...colors.map((color, colorIndex) =>
      buildTemplateLayer({
        layer: `evo-disc-${color}`,
        box: disc,
        source: { x: 0, y: 0, width: 0.5, height: 1 },
        clipPath: colors.length > 1 ? buildSectorPath({ disc, index: colorIndex, count: colors.length }) : undefined,
      }),
    ),
    buildTemplateLayer({ layer: index === 0 ? "evo-ring-first" : "evo-ring", box: ring }),
    ...colors.map((color) => buildTemplateLayer({ layer: `evo-wedge-${color}`, box: ring })),
    buildText(`Lv.${group.level}`, LEVEL),
    buildText(String(group.memoryCost), COST),
  ];
}

export function buildTemplateEvoCosts({ evoCosts, bottom }: Params): CustomCardFaceCommand[] {
  const groups = groupEvoCosts(evoCosts);
  const scale = getEvoCostsScale({ count: groups.length, height: bottom - customCardTemplateMetrics.evoTop });
  return groups.flatMap((group, index) => buildGroup({ group, index, scale }));
}
