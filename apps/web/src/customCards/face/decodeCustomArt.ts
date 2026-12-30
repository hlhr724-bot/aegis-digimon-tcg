import { CustomCardImageError } from "@/customCards/face/CustomCardImageError";
import { CustomCardImageProblem } from "@/customCards/face/CustomCardImageProblem";

export async function decodeCustomArt(art: Blob | string): Promise<ImageBitmap> {
  try {
    let blob = art;
    if (typeof blob === "string") {
      const response = await fetch(blob);
      if (!response.ok) {
        throw new Error(`art_response_${response.status}`);
      }
      blob = await response.blob();
    }
    return await createImageBitmap(blob, { imageOrientation: "from-image" });
  } catch {
    throw new CustomCardImageError(CustomCardImageProblem.UNREADABLE.value);
  }
}
