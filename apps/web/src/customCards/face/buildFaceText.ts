import type { FaceTextCommand } from "@/customCards/face/CustomCardFaceCommand";
import { CustomCardFaceCommandKind } from "@/customCards/face/CustomCardFaceCommandKind";
import { customCardFacePalette } from "@/customCards/face/customCardFacePalette";

type Params = Pick<FaceTextCommand, "text" | "x" | "y" | "font"> &
  Partial<Pick<FaceTextCommand, "fill" | "align" | "stroke" | "strokeWidth" | "isSideways">>;

export function buildFaceText({
  fill = customCardFacePalette.onInk,
  align = "center",
  ...text
}: Params): FaceTextCommand {
  return { kind: CustomCardFaceCommandKind.TEXT.value, fill, align, ...text };
}
