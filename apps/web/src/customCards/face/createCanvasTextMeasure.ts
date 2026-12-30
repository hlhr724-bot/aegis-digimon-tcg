import type { MeasureText } from "@/customCards/face/MeasureText";

export function createCanvasTextMeasure(context: CanvasRenderingContext2D): MeasureText {
  return ({ text, font }) => {
    context.font = font;
    return context.measureText(text).width;
  };
}
