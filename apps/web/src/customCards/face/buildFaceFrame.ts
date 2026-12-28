import type { GameColor } from "@/design/theme";
import { buildSplitFill } from "@/customCards/face/buildSplitFill";
import type { CustomCardFaceCommand, FaceBox } from "@/customCards/face/CustomCardFaceCommand";
import { CustomCardFaceCommandKind } from "@/customCards/face/CustomCardFaceCommandKind";
import { customCardFaceMetrics } from "@/customCards/face/customCardFaceMetrics";
import { customCardFacePalette } from "@/customCards/face/customCardFacePalette";
import type { CustomCardFaceColors } from "@/customCards/face/CustomCardFaceColors";
import { mixHexColors } from "@/customCards/face/mixHexColors";

type SideParams = FaceBox & { color: GameColor };

const INNER_LINE_WIDTH = 3;

function buildFrameFill(color: GameColor) {
  return {
    line: [0, 0, 0, customCardFaceMetrics.height] as const,
    stops: [
      [0, mixHexColors({ from: color.base, to: "#ffffff", share: 0.18 })],
      [0.45, color.base],
      [1, color.edge],
    ] as const,
  };
}

function buildSide({ color, ...box }: SideParams): CustomCardFaceCommand {
  return { kind: CustomCardFaceCommandKind.RECT.value, ...box, fill: buildFrameFill(color) };
}

export function buildFaceFrame({ first, second, third }: CustomCardFaceColors): CustomCardFaceCommand[] {
  const { width, height, frame, innerWidth, innerRight, innerBottom } = customCardFaceMetrics;
  const side = { y: 0, width: frame, height };
  const bar = {
    x: 0,
    width,
    height: frame,
    first: buildFrameFill(first),
    second: second && buildFrameFill(second),
    third: third && buildFrameFill(third),
  };
  return [
    buildSide({ ...side, x: 0, color: first }),
    buildSide({ ...side, x: innerRight, color: third ?? second ?? first }),
    ...buildSplitFill({ ...bar, y: 0 }),
    ...buildSplitFill({ ...bar, y: innerBottom }),
    {
      kind: CustomCardFaceCommandKind.PATH.value,
      path: `M${frame} ${frame}h${innerWidth}V${innerBottom}h${-innerWidth}Z`,
      stroke: customCardFacePalette.ink,
      strokeWidth: INNER_LINE_WIDTH,
    },
  ];
}
