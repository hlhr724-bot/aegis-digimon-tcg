import { buildTemplateLayer } from "@/customCards/face/buildTemplateLayer";
import type { FaceLayerCommand } from "@/customCards/face/CustomCardFaceCommand";
import type { CustomCardFrameColor } from "@/customCards/face/CustomCardFrameColor";
import { customCardTemplateMetrics } from "@/customCards/face/customCardTemplateMetrics";
import { getTemplateX } from "@/customCards/face/getTemplateX";
import { getTemplateY } from "@/customCards/face/getTemplateY";

type Point = readonly [x: number, y: number];
type Params = { colors: readonly CustomCardFrameColor[]; optionColors: readonly CustomCardFrameColor[] };

const { width: RIGHT, height: BOTTOM } = customCardTemplateMetrics;
const ZONES = {
  topLeft: [
    [0, 0],
    [2130, 0],
    [1597, 533],
    [1597, 2633],
    [532, 2633],
    [0, 3165],
  ],
  left: [
    [0, 0],
    [1065, 0],
    [532, 533],
    [532, 2633],
    [0, 3165],
  ],
  top: [
    [1065, 0],
    [2130, 0],
    [1597, 533],
    [1597, 2633],
    [532, 2633],
    [532, 533],
  ],
  right: [
    [2130, 0],
    [RIGHT, 0],
    [RIGHT, 2923],
    [2600, 3300],
    [1597, 2633],
    [1597, 533],
  ],
  bottomLeft: [
    [0, 3165],
    [532, 2633],
    [1597, 2633],
    [2600, 3300],
    [1891, BOTTOM],
    [0, BOTTOM],
  ],
  bottomRight: [
    [2600, 3300],
    [RIGHT, 2923],
    [RIGHT, BOTTOM],
    [1891, BOTTOM],
  ],
} satisfies Record<string, readonly Point[]>;

function buildZonePath(points: readonly Point[]): string {
  return `M${points.map(([x, y]) => `${getTemplateX(x)} ${getTemplateY(y)}`).join("L")}Z`;
}

export function buildTemplateDualOutline({ colors, optionColors }: Params): FaceLayerCommand[] {
  const [first, middle] = colors;
  const zones = [
    ...(colors.length > 2
      ? [
          { color: first, points: ZONES.left },
          { color: middle, points: ZONES.top },
        ]
      : [{ color: first, points: ZONES.topLeft }]),
    { color: colors.at(-1), points: ZONES.right },
    { color: optionColors[0], points: ZONES.bottomLeft },
    { color: optionColors.at(-1), points: ZONES.bottomRight },
  ];
  return zones.map(({ color, points }) =>
    buildTemplateLayer({
      layer: `dual-${color}`,
      box: { x: 0, y: 0, width: RIGHT, height: BOTTOM },
      clipPath: buildZonePath(points),
    }),
  );
}
