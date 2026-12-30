import type { FaceFont } from "@/customCards/face/CustomCardFaceCommand";
import type { FaceTextMeasurer } from "@/customCards/face/createFaceTextMeasurer";
import type { CustomCardTextRun } from "@/customCards/face/splitCustomCardText";
import { wrapCustomCardText, type CustomCardTextLine } from "@/customCards/face/wrapCustomCardText";

type Params = {
  runs: readonly CustomCardTextRun[];
  lines: CustomCardTextLine[];
  font: FaceFont;
  measure: FaceTextMeasurer;
};

export function balanceTextLines({ runs, lines, font, measure }: Params): CustomCardTextLine[] {
  let balanced = lines;
  while (balanced.length > 1) {
    const width = Math.max(...balanced.map((line) => line.width)) - 1;
    const narrower = wrapCustomCardText({ runs, width, font, measure });
    const isNarrower = Math.max(...narrower.map((line) => line.width)) <= width;
    if (narrower.length > lines.length || !isNarrower) {
      return balanced;
    }
    balanced = narrower;
  }
  return balanced;
}
