import type { FaceFont } from "@/customCards/face/CustomCardFaceCommand";
import type { FaceTextMeasurer } from "@/customCards/face/createFaceTextMeasurer";
import { CustomCardTextTone } from "@/customCards/face/CustomCardTextTone";
import type { CustomCardTextLine } from "@/customCards/face/wrapCustomCardText";

type Params = { line: CustomCardTextLine; width: number; font: FaceFont; measure: FaceTextMeasurer };

const ELLIPSIS = "…";

export function endLineWithEllipsis({ line, width, font, measure }: Params): CustomCardTextLine {
  const ellipsisWidth = measure({ text: ELLIPSIS, font });
  const runs = [...line.runs];
  let run = runs.pop();
  while (run) {
    const isWord = run.tone === CustomCardTextTone.PLAIN.value || run.tone === CustomCardTextTone.REMINDER.value;
    if (!isWord && run.x + run.width + ellipsisWidth <= width) {
      const x = run.x + run.width;
      const ellipsis = { text: ELLIPSIS, tone: CustomCardTextTone.PLAIN.value, x, width: ellipsisWidth };
      return { runs: [...runs, run, ellipsis], width: x + ellipsisWidth };
    }
    let characters = isWord ? Array.from(run.text) : [];
    while (characters.length > 0) {
      const text = `${characters.join("").trimEnd()}${ELLIPSIS}`;
      const textWidth = measure({ text, font });
      if (run.x + textWidth <= width) {
        return { runs: [...runs, { ...run, text, width: textWidth }], width: run.x + textWidth };
      }
      characters = characters.slice(0, -1);
    }
    run = runs.pop();
  }
  return {
    runs: [{ text: ELLIPSIS, tone: CustomCardTextTone.PLAIN.value, x: 0, width: ellipsisWidth }],
    width: ellipsisWidth,
  };
}
