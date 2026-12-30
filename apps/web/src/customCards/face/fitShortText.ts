import type { FaceFont } from "@/customCards/face/CustomCardFaceCommand";
import type { FaceTextMeasurer } from "@/customCards/face/createFaceTextMeasurer";
import { endLineWithEllipsis } from "@/customCards/face/endLineWithEllipsis";
import type { CustomCardTextRun } from "@/customCards/face/splitCustomCardText";
import { wrapCustomCardText, type CustomCardTextLine } from "@/customCards/face/wrapCustomCardText";

type Params = {
  runs: readonly CustomCardTextRun[];
  width: number;
  font: Omit<FaceFont, "size">;
  sizes: { max: number; twoLineMax: number; min: number };
  measure: FaceTextMeasurer;
};

type Result = { lines: CustomCardTextLine[]; font: FaceFont; isCut: boolean };

const LINES_MAX = 2;

export function fitShortText({ runs, width, font, sizes, measure }: Params): Result {
  for (let size = sizes.max; size >= sizes.min; size -= 1) {
    const sizedFont = { ...font, size };
    const lines = wrapCustomCardText({ runs, width, font: sizedFont, measure });
    if (lines.length <= (size > sizes.twoLineMax ? 1 : LINES_MAX)) {
      return { lines, font: sizedFont, isCut: false };
    }
  }
  const minFont = { ...font, size: sizes.min };
  const lines = wrapCustomCardText({ runs, width, font: minFont, measure }).slice(0, LINES_MAX);
  const lastLine = lines.pop();
  if (lastLine) {
    lines.push(endLineWithEllipsis({ line: lastLine, width, font: minFont, measure }));
  }
  return { lines, font: minFont, isCut: true };
}
