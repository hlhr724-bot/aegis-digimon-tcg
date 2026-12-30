import type { CustomCardFaceCommand, FaceFont } from "@/customCards/face/CustomCardFaceCommand";
import { CustomCardFaceCommandKind } from "@/customCards/face/CustomCardFaceCommandKind";
import { buildColorDot } from "@/customCards/face/buildColorDot";
import { buildChamferedPath } from "@/customCards/face/buildChamferedPath";
import type { CustomCardFrameColor } from "@/customCards/face/CustomCardFrameColor";
import { customCardTagMetrics } from "@/customCards/face/customCardTagMetrics";
import { CustomCardTextTone } from "@/customCards/face/CustomCardTextTone";
import { getTextRunFont } from "@/customCards/face/getTextRunFont";
import { getTextRunPadding } from "@/customCards/face/getTextRunPadding";
import type { CustomCardTextLine } from "@/customCards/face/wrapCustomCardText";

export type CustomCardTextTheme = {
  text: string;
  reminder: string;
  stroke?: string;
  tags: Partial<Record<CustomCardTextTone, { fill: string | readonly [top: string, bottom: string]; text: string }>>;
};

type Params = { line: CustomCardTextLine; x: number; baseline: number; font: FaceFont; theme: CustomCardTextTheme };

const CAP_HEIGHT_SHARE = 0.727;
const TAG_GAP = 1;
const TEXT_STROKE_SHARE = 0.2;

export function buildTextLineCommands({ line, x, baseline, font, theme }: Params): CustomCardFaceCommand[] {
  return line.runs.flatMap((run): CustomCardFaceCommand[] => {
    if (run.tone === CustomCardTextTone.COLOR.value) {
      return [
        buildColorDot({
          color: run.text as CustomCardFrameColor,
          centerX: x + run.x + run.width / 2,
          centerY: baseline - (font.size * CAP_HEIGHT_SHARE) / 2,
          size: font.size,
        }),
      ];
    }
    const runFont = getTextRunFont({ tone: run.tone, font });
    const tag = theme.tags[run.tone];
    if (!tag) {
      const fill = run.tone === CustomCardTextTone.REMINDER.value ? theme.reminder : theme.text;
      return [
        {
          kind: CustomCardFaceCommandKind.TEXT.value,
          text: run.text,
          x: x + run.x,
          y: baseline,
          font: runFont,
          fill,
          align: "left",
          ...(theme.stroke ? { stroke: theme.stroke, strokeWidth: font.size * TEXT_STROKE_SHARE } : {}),
        },
      ];
    }
    const height = font.size * customCardTagMetrics.heightShare;
    const centerY = baseline - (font.size * CAP_HEIGHT_SHARE) / 2;
    const cut = run.tone === CustomCardTextTone.KEYWORD.value ? height / 2 : height / 5;
    return [
      {
        kind: CustomCardFaceCommandKind.PATH.value,
        path: buildChamferedPath({
          x: x + run.x + TAG_GAP,
          y: centerY - height / 2,
          width: run.width - 2 * TAG_GAP,
          height,
          topLeft: cut,
          topRight: cut,
          bottomRight: cut,
          bottomLeft: cut,
        }),
        fill:
          typeof tag.fill === "string"
            ? tag.fill
            : {
                line: [0, centerY - height / 2, 0, centerY + height / 2],
                stops: [
                  [0, tag.fill[0]],
                  [1, tag.fill[1]],
                ],
              },
      },
      {
        kind: CustomCardFaceCommandKind.TEXT.value,
        text: run.text,
        x: x + run.x + getTextRunPadding({ tone: run.tone, size: font.size }),
        y: centerY + (runFont.size * CAP_HEIGHT_SHARE) / 2,
        font: runFont,
        fill: tag.text,
        align: "left",
      },
    ];
  });
}
