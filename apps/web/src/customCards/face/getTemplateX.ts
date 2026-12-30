import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { customCardTemplateMetrics } from "@/customCards/face/customCardTemplateMetrics";

export function getTemplateX(x: number): number {
  return (x * customCardLimits.faceWidth) / customCardTemplateMetrics.width;
}
