import type { CustomCardFaceCommand, FaceFont } from "@/customCards/face/CustomCardFaceCommand";
import { CustomCardFaceCommandKind } from "@/customCards/face/CustomCardFaceCommandKind";
import { buildChamferedPath } from "@/customCards/face/buildChamferedPath";
import { customCardTagMetrics } from "@/customCards/face/customCardTagMetrics";
import { CustomCardTextTone } from "@/customCards/face/CustomCardTextTone";
import { getTextRunFont } from "@/customCards/face/getTextRunFont";
import { getTextRunPadding } from "@/customCards/face/getTextRunPadding";
import type { CustomCardTextLine } from "@/customCards/face/wrapCustomCardText";

export type CustomCardTextTheme = {
  text: string;
  reminder: string;
  stroke?: string;
  tags: Partial<Record<CustomCardTextTone, { fill: string; text: string }>>;
};

type Params = { line: CustomCardTextLine; x: number; baseline: number; font: FaceFont; theme: CustomCardTextTheme };

const CAP_HEIGHT_SHARE = 0.727;
const TAG_GAP = 1;
const TEXT_STROKE_SHARE = 0.2;

export function buildTextLineCommands({ line, x, baseline, font, theme }: Params): CustomCardFaceCommand[] {
  return line.runs.flatMap((run): CustomCardFaceCommand[] => {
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
        fill: tag.fill,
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
