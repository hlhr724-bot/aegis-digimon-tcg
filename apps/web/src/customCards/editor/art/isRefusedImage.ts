import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import { AccountApiError } from "@/account/client";

const REFUSED_CODES: ReadonlySet<string | undefined> = new Set([
  "nsfw_image",
  CustomCardsError.INVALID_IMAGE.value,
  CustomCardsError.IMAGE_TOO_LARGE.value,
]);

export function isRefusedImage(error: unknown): boolean {
  return error instanceof AccountApiError && REFUSED_CODES.has(error.code);
}
