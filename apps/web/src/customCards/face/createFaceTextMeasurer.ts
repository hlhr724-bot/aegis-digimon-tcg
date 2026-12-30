import type { FaceFont } from "@/customCards/face/CustomCardFaceCommand";
import { formatFaceFont } from "@/customCards/face/formatFaceFont";
import type { MeasureText } from "@/customCards/face/MeasureText";

type MeasureParams = { text: string; font: FaceFont };

export type FaceTextMeasurer = (params: MeasureParams) => number;

const REFERENCE_SIZE = 100;

export function createFaceTextMeasurer(measureText: MeasureText): FaceTextMeasurer {
  const widths = new Map<string, number>();
  return ({ text, font }) => {
    const referenceFont = formatFaceFont({ ...font, size: REFERENCE_SIZE });
    const key = `${referenceFont}\n${text}`;
    const width = widths.get(key) ?? measureText({ text, font: referenceFont });
    widths.set(key, width);
    return (width * font.size) / REFERENCE_SIZE;
  };
}
