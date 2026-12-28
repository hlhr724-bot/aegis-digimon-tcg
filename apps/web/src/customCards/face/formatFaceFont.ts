import type { FaceFont } from "@/customCards/face/CustomCardFaceCommand";

export function formatFaceFont({ family, size, weight }: FaceFont): string {
  return `${weight} ${size}px ${family}`;
}
