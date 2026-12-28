import type { FaceBox, FaceLayerCommand } from "@/customCards/face/CustomCardFaceCommand";
import { CustomCardFaceCommandKind } from "@/customCards/face/CustomCardFaceCommandKind";
import { getTemplateBox } from "@/customCards/face/getTemplateBox";

type Params = { layer: string; box: FaceBox; source?: FaceBox; clipPath?: string };

const WHOLE_LAYER: FaceBox = { x: 0, y: 0, width: 1, height: 1 };

export function buildTemplateLayer({ layer, box, source = WHOLE_LAYER, clipPath }: Params): FaceLayerCommand {
  return {
    kind: CustomCardFaceCommandKind.LAYER.value,
    layer,
    source,
    ...getTemplateBox(box),
    ...(clipPath ? { clipPath } : {}),
  };
}
