import type { FaceFont } from "@/customCards/face/CustomCardFaceCommand";

export function formatFaceFont({ family, size, weight, isItalic }: FaceFont): string {
  return `${isItalic ? "italic " : ""}${weight} ${size}px ${family}`;
}
