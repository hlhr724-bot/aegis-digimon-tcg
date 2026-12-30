import type { FaceBox } from "@/customCards/face/CustomCardFaceCommand";
import { getTemplateX } from "@/customCards/face/getTemplateX";
import { getTemplateY } from "@/customCards/face/getTemplateY";

export function getTemplateBox({ x, y, width, height }: FaceBox): FaceBox {
  return { x: getTemplateX(x), y: getTemplateY(y), width: getTemplateX(width), height: getTemplateY(height) };
}
