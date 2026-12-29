import type { FaceBox } from "@/customCards/face/CustomCardFaceCommand";
import { customCardEvoRingMetrics } from "@/customCards/face/customCardEvoRingMetrics";
import { customCardTemplateMetrics } from "@/customCards/face/customCardTemplateMetrics";
import { getEvoCostsScale } from "@/customCards/face/getEvoCostsScale";
import type { EvoCostGroup } from "@/customCards/face/groupEvoCosts";

type Params = { groups: readonly EvoCostGroup[]; effectTop: number };
export type EvoRingLayout = { group: EvoCostGroup; ring: FaceBox; scale: number; strip?: FaceBox };

const CENTER_X = 339;
const STRIP = { x: 433, y: 135, costWidth: 208, height: 216 };

export function getEvoRingLayout({ groups, effectTop }: Params): EvoRingLayout[] {
  const { evoTop } = customCardTemplateMetrics;
  const { size, centerX, step, effectGap } = customCardEvoRingMetrics;
  const scale = getEvoCostsScale({ count: groups.length, height: effectTop - effectGap - evoTop });
  return groups.map((group, index) => {
    const ring = {
      x: CENTER_X - centerX * scale,
      y: evoTop + index * step * scale,
      width: size * scale,
      height: size * scale,
    };
    const strip =
      group.costs.length > 1
        ? {
            x: ring.x + STRIP.x * scale,
            y: ring.y + STRIP.y * scale,
            width: STRIP.costWidth * group.costs.length * scale,
            height: STRIP.height * scale,
          }
        : undefined;
    return { group, ring, strip, scale };
  });
}
