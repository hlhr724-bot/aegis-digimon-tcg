import { getCustomImageUrl } from "@/customCards/api/getCustomImageUrl";
import { CustomCardImageError } from "@/customCards/face/CustomCardImageError";
import { CustomCardImageProblem } from "@/customCards/face/CustomCardImageProblem";

export async function loadCustomArt(hash: string): Promise<Blob> {
  const response = await fetch(getCustomImageUrl(hash), { credentials: "include" });
  if (!response.ok) {
    throw new CustomCardImageError(CustomCardImageProblem.UNREADABLE.value);
  }
  return response.blob();
}
