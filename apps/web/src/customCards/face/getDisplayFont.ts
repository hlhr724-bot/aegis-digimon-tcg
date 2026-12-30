import type { FaceFont } from "@/customCards/face/CustomCardFaceCommand";
import { customCardFaceFonts } from "@/customCards/face/customCardFaceFonts";

type Params = { size: number; weight?: number };

export function getDisplayFont({ size, weight = 800 }: Params): FaceFont {
  return { family: customCardFaceFonts.display, size, weight };
}
