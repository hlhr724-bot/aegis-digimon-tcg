import type { CustomCardFaceInput } from "@/customCards/face/CustomCardFaceInput";
import type { CustomCardFrameLayers } from "@/customCards/face/CustomCardFrameLayers";
import { layoutCustomCardFace, type CustomCardFaceLayout } from "@/customCards/face/layoutCustomCardFace";
import { loadCustomCardFrameLayers } from "@/customCards/face/loadCustomCardFrameLayers";
import type { MeasureText } from "@/customCards/face/MeasureText";

type Params = CustomCardFaceInput & { measureText: MeasureText };
type Result = CustomCardFaceLayout & { frameLayers?: CustomCardFrameLayers };

export async function layoutLoadedCardFace(params: Params): Promise<Result> {
  const layout = layoutCustomCardFace({ ...params, hasTemplateFrame: true });
  const frameLayers = await loadCustomCardFrameLayers({ commands: layout.commands });
  return frameLayers ? { ...layout, frameLayers } : layoutCustomCardFace(params);
}
