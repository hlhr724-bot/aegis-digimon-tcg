import { buildChamferedPath } from "@/customCards/face/buildChamferedPath";
import type { CustomCardFaceCommand, FaceBox, FaceFill } from "@/customCards/face/CustomCardFaceCommand";
import { CustomCardFaceCommandKind } from "@/customCards/face/CustomCardFaceCommandKind";
import type { CustomCardFrameColor } from "@/customCards/face/CustomCardFrameColor";
import { customCardFrameFills } from "@/customCards/face/customCardFrameFills";
import { CustomCardFramedLine } from "@/customCards/face/CustomCardFramedLine";
import { customCardFramedLineMetrics } from "@/customCards/face/customCardFramedLineMetrics";
import { CustomCardTextTone } from "@/customCards/face/CustomCardTextTone";
import { getFramedLinePaint } from "@/customCards/face/getFramedLinePaint";
import type { CustomCardTextLine } from "@/customCards/face/wrapCustomCardText";

type Params = {
  kind: CustomCardFramedLine;
  lines: readonly CustomCardTextLine[];
  x: number;
  top: number;
  lineHeight: number;
  fontSize: number;
};
type StrokeParams = Pick<Params, "lines"> & { box: FaceBox; stroke: string };

function buildSlantedPath({ x, y, width, height, slant }: FaceBox & { slant: number }): string {
  const right = x + width;
  const bottom = y + height;
  return `M${x + slant} ${y}L${right} ${y}L${right - slant} ${bottom}L${x} ${bottom}Z`;
}

function getMaterialStroke({ lines, box, stroke }: StrokeParams): FaceFill {
  const colors = lines
    .flatMap(({ runs }) => runs)
    .filter(({ tone }) => tone === CustomCardTextTone.COLOR.value)
    .map(({ text }) => customCardFrameFills[text as CustomCardFrameColor]);
  if (colors.length < 2) {
    return colors[0] ?? stroke;
  }
  return {
    line: [box.x, 0, box.x + box.width, 0],
    stops: colors.map((color, index) => [index / (colors.length - 1), color] as const),
  };
}

export function buildLineFrame({ kind, lines, x, top, lineHeight, fontSize }: Params): CustomCardFaceCommand {
  const { textInsetShare, outdentShare, paddingYShare, cornerShare, slantShare, strokeShare } =
    customCardFramedLineMetrics;
  const { fill, stroke } = getFramedLinePaint(kind);
  const isSlanted = kind === CustomCardFramedLine.DNA_DIGIVOLVE.value;
  const corner = kind === CustomCardFramedLine.RULE.value ? 0 : fontSize * cornerShare;
  const box = {
    x: x - fontSize * outdentShare,
    y: top - fontSize * paddingYShare,
    width: Math.max(...lines.map(({ width }) => width)) + 2 * fontSize * (textInsetShare + outdentShare),
    height: lines.length * lineHeight + 2 * fontSize * paddingYShare,
  };
  return {
    kind: CustomCardFaceCommandKind.PATH.value,
    path: isSlanted
      ? buildSlantedPath({ ...box, slant: fontSize * slantShare })
      : buildChamferedPath({
          ...box,
          topLeft: corner,
          topRight: corner,
          bottomRight: corner,
          bottomLeft: corner,
        }),
    fill,
    stroke: isSlanted ? getMaterialStroke({ lines, box, stroke }) : stroke,
    strokeWidth: fontSize * strokeShare,
  };
}
