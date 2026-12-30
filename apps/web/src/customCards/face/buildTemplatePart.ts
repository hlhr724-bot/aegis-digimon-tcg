import { buildChamferedPath } from "@/customCards/face/buildChamferedPath";
import { buildFacePath } from "@/customCards/face/buildFacePath";
import type { CustomCardFaceCommand, FaceBox } from "@/customCards/face/CustomCardFaceCommand";
import { getTemplateBox } from "@/customCards/face/getTemplateBox";

export type TemplatePartCorners = { topLeft?: number; topRight?: number; bottomRight?: number; bottomLeft?: number };
type Params = { box: FaceBox; fill: string; corners?: TemplatePartCorners };

export function buildTemplatePart({ box, fill, corners }: Params): CustomCardFaceCommand {
  return buildFacePath({ path: buildChamferedPath({ ...getTemplateBox(box), ...corners }), fill });
}
