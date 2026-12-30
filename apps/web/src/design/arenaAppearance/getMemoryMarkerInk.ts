import { contrastRatio } from "@/design/interfaceThemeColors";

export function getMemoryMarkerInk(color: string): string {
  return contrastRatio("#000000", color) >= contrastRatio("#ffffff", color) ? "#000000" : "#ffffff";
}
