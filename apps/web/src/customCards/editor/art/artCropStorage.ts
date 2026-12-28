import type { CustomCardArtCrop } from "@/customCards/face/CustomCardArtCrop";

const KEY_PREFIX = "aegis.custom-card-art-position.";

function isArtCrop(value: unknown): value is CustomCardArtCrop {
  return (
    typeof value === "object" &&
    value !== null &&
    ["zoom", "offsetX", "offsetY"].every((key) => Number.isFinite((value as Record<string, unknown>)[key]))
  );
}

export const artCropStorage = {
  read(hash: string): CustomCardArtCrop | undefined {
    try {
      const crop: unknown = JSON.parse(localStorage.getItem(`${KEY_PREFIX}${hash}`) ?? "null");
      return isArtCrop(crop) ? crop : undefined;
    } catch {
      return undefined;
    }
  },
  write({ hash, crop }: { hash: string; crop: CustomCardArtCrop }): void {
    try {
      localStorage.setItem(`${KEY_PREFIX}${hash}`, JSON.stringify(crop));
    } catch {
      return;
    }
  },
};
