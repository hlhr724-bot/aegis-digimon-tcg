import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { customCardTemplateMetrics } from "@/customCards/face/customCardTemplateMetrics";

export function getTemplateY(y: number): number {
  return (y * customCardLimits.faceHeight) / customCardTemplateMetrics.height;
}
