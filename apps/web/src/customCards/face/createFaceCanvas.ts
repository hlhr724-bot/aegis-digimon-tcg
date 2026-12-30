import { CustomCardImageError } from "@/customCards/face/CustomCardImageError";
import { CustomCardImageProblem } from "@/customCards/face/CustomCardImageProblem";

type Params = { width: number; height: number };
type Result = { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D };

export function createFaceCanvas({ width, height }: Params): Result {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new CustomCardImageError(CustomCardImageProblem.RENDER_FAILED.value);
  }
  return { canvas, context };
}
