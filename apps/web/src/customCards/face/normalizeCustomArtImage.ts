import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { createFaceCanvas } from "@/customCards/face/createFaceCanvas";
import { CustomCardImageError } from "@/customCards/face/CustomCardImageError";
import { CustomCardImageProblem } from "@/customCards/face/CustomCardImageProblem";
import { decodeCustomArt } from "@/customCards/face/decodeCustomArt";
import { encodeCustomCardJpeg } from "@/customCards/face/encodeCustomCardJpeg";

type Params = { file: Blob };

const FILE_SIGNATURES = [
  [0xff, 0xd8, 0xff],
  [0x89, 0x50, 0x4e, 0x47],
] as const;
const SIGNATURE_LENGTH = 4;

async function isPngOrJpeg(file: Blob): Promise<boolean> {
  const bytes = new Uint8Array(await file.slice(0, SIGNATURE_LENGTH).arrayBuffer());
  return FILE_SIGNATURES.some((signature) => signature.every((byte, index) => bytes[index] === byte));
}

export async function normalizeCustomArtImage({ file }: Params): Promise<Blob> {
  if (!(await isPngOrJpeg(file))) {
    throw new CustomCardImageError(CustomCardImageProblem.UNSUPPORTED_TYPE.value);
  }
  const image = await decodeCustomArt(file);
  try {
    const scale = Math.min(1, customCardLimits.artMaxSide / Math.max(image.width, image.height));
    const width = Math.max(1, Math.round(image.width * scale));
    const height = Math.max(1, Math.round(image.height * scale));
    const { canvas, context } = createFaceCanvas({ width, height });
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, width, height);
    return await encodeCustomCardJpeg(canvas);
  } finally {
    image.close();
  }
}
