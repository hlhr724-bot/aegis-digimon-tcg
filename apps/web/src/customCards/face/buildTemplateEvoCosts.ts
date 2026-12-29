import { buildEvoCostStrip } from "@/customCards/face/buildEvoCostStrip";
import { buildFaceText } from "@/customCards/face/buildFaceText";
import { buildTemplateLayer } from "@/customCards/face/buildTemplateLayer";
import type { CustomCardFaceCommand, FaceBox } from "@/customCards/face/CustomCardFaceCommand";
import { getCenteredBaseline } from "@/customCards/face/getCenteredBaseline";
import { getCustomCardFrameColors } from "@/customCards/face/getCustomCardFrameColors";
import type { EvoRingLayout } from "@/customCards/face/getEvoRingLayout";
import { getTemplateBox } from "@/customCards/face/getTemplateBox";
import { getTemplateFont } from "@/customCards/face/getTemplateFont";
import { getTemplateInk } from "@/customCards/face/getTemplateInk";
import { getTemplateY } from "@/customCards/face/getTemplateY";

type SectorParams = { disc: FaceBox; index: number; count: number };

const DISC = { x: 115, y: 108, size: 272 };
const LEVEL_ONLY = { centerY: 244, size: 102 };
const LEVEL = { centerY: 178, size: 66 };
const COST = { centerY: 282, size: 158 };
const TEXT_CENTER_X = 251;
const FIRST_SECTOR_ANGLE = (-3 * Math.PI) / 4;

function buildSectorPath({ disc, index, count }: SectorParams): string {
  const { x, y, width, height } = getTemplateBox(disc);
  const centerX = x + width / 2;
  const centerY = y + height / 2;
  const getPoint = (step: number) => {
    const angle = (count === 2 ? Math.PI / 2 : FIRST_SECTOR_ANGLE) + (step * 2 * Math.PI) / count;
    return `${centerX + Math.cos(angle) * width} ${centerY + Math.sin(angle) * width}`;
  };
  return `M${centerX} ${centerY}L${getPoint(index)}A${width} ${width} 0 0 1 ${getPoint(index + 1)}Z`;
}

function buildGroup({ group, ring, scale, strip }: EvoRingLayout, index: number): CustomCardFaceCommand[] {
  const colors = getCustomCardFrameColors(group.costs.flatMap((cost) => cost.colors));
  const place = (x: number, y: number, size: number): FaceBox => ({
    x: ring.x + x * scale,
    y: ring.y + y * scale,
    width: size * scale,
    height: size * scale,
  });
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
    ...(strip ? buildEvoCostStrip({ costs: group.costs, box: getTemplateBox(strip) }) : []),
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
    buildText(`Lv.${group.level}`, strip ? LEVEL_ONLY : LEVEL),
    ...(strip ? [] : [buildText(String(group.costs[0]!.memoryCost), COST)]),
  ];
}

export function buildTemplateEvoCosts(layout: readonly EvoRingLayout[]): CustomCardFaceCommand[] {
  return layout.flatMap(buildGroup);
}
