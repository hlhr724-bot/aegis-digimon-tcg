import type { CardArtPosition, CustomCardArtCrop } from "@/customCards/face/CustomCardArtCrop";

const KEY_PREFIX = "aegis.custom-card-art-position.";

function isPosition(value: unknown): value is CardArtPosition {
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
      if (!isPosition(crop)) {
        return undefined;
      }
      if ("inherited" in crop && !isPosition(crop.inherited)) {
        const { zoom, offsetX, offsetY } = crop;
        return { zoom, offsetX, offsetY };
      }
      return crop;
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
