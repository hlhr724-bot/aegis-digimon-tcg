import type { CustomCardFrameColor } from "@/customCards/face/CustomCardFrameColor";
import { customCardFacePalette } from "@/customCards/face/customCardFacePalette";

type Result = { fill: string; stroke?: string };

const LIGHT_COLORS: ReadonlySet<CustomCardFrameColor> = new Set(["yellow", "white"]);

export function getTemplateInk(colors: readonly CustomCardFrameColor[]): Result {
  const lightCount = colors.filter((color) => LIGHT_COLORS.has(color)).length;
  if (lightCount === colors.length) {
    return { fill: customCardFacePalette.ink };
  }
  return { fill: "#ffffff", ...(lightCount > 0 ? { stroke: customCardFacePalette.ink } : {}) };
}
