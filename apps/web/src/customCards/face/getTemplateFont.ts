import type { FaceFont } from "@/customCards/face/CustomCardFaceCommand";
import { customCardFaceFonts } from "@/customCards/face/customCardFaceFonts";

type Params = { family: "text" | "numbers"; size: number };

export function getTemplateFont({ family, size }: Params): FaceFont {
  return { family: customCardFaceFonts[family], size, weight: 700 };
}
