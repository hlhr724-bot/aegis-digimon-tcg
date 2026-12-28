import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { CustomCardImageError } from "@/customCards/face/CustomCardImageError";
import { CustomCardImageProblem } from "@/customCards/face/CustomCardImageProblem";

const QUALITY_STEPS = [0.92, 0.86, 0.8, 0.73, 0.66, 0.58, 0.5, 0.42] as const;

function encode(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new CustomCardImageError(CustomCardImageProblem.RENDER_FAILED.value))),
      customCardLimits.faceMimeType,
      quality,
    ),
  );
}

export async function encodeCustomCardJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  for (const quality of QUALITY_STEPS) {
    const blob = await encode(canvas, quality);
    if (blob.size <= customCardLimits.imageMaxBytes) {
      return blob;
    }
  }
  throw new CustomCardImageError(CustomCardImageProblem.TOO_LARGE.value);
}
