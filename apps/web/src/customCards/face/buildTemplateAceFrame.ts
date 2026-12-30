import { buildTemplateColorLayers } from "@/customCards/face/buildTemplateColorLayers";
import type { CustomCardFaceCommand } from "@/customCards/face/CustomCardFaceCommand";
import { CustomCardFaceCommandKind } from "@/customCards/face/CustomCardFaceCommandKind";
import type { CustomCardFrameColor } from "@/customCards/face/CustomCardFrameColor";
import { customCardFrameFills } from "@/customCards/face/customCardFrameFills";
import { customCardTemplateMetrics } from "@/customCards/face/customCardTemplateMetrics";
import { getTemplateBox } from "@/customCards/face/getTemplateBox";

type Params = { colors: readonly CustomCardFrameColor[] };

const CORNER_SIZE = 140;

export function buildTemplateAceFrame({ colors }: Params): CustomCardFaceCommand[] {
  const { width, height } = customCardTemplateMetrics;
  const corners = [
    { x: 0, color: colors[0] ?? "white" },
    { x: width - CORNER_SIZE, color: colors.at(-1) ?? "white" },
  ].flatMap(({ x, color }) =>
    [0, height - CORNER_SIZE].map((y) => ({
      kind: CustomCardFaceCommandKind.RECT.value,
      ...getTemplateBox({ x, y, width: CORNER_SIZE, height: CORNER_SIZE }),
      fill: customCardFrameFills[color],
    })),
  );
  return [
    ...corners,
    ...buildTemplateColorLayers({
      colors,
      getLayer: (color) => `ace-${color}`,
      box: { x: 0, y: 0, width, height },
    }),
  ];
}
