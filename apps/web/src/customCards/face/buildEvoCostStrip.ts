import { buildChamferedPath } from "@/customCards/face/buildChamferedPath";
import { buildFacePath } from "@/customCards/face/buildFacePath";
import { buildFaceText } from "@/customCards/face/buildFaceText";
import type { CustomCardFaceCommand, FaceBox } from "@/customCards/face/CustomCardFaceCommand";
import { customCardFacePalette } from "@/customCards/face/customCardFacePalette";
import { customCardFrameFills } from "@/customCards/face/customCardFrameFills";
import { getCenteredBaseline } from "@/customCards/face/getCenteredBaseline";
import { getCustomCardFrameColors } from "@/customCards/face/getCustomCardFrameColors";
import { getTemplateFont } from "@/customCards/face/getTemplateFont";
import { getTemplateInk } from "@/customCards/face/getTemplateInk";
import type { EvoCostGroup } from "@/customCards/face/groupEvoCosts";

type Params = { costs: EvoCostGroup["costs"]; box: FaceBox };

export function buildEvoCostStrip({ costs, box }: Params): CustomCardFaceCommand[] {
  const { x, y, width, height } = box;
  const border = height * 0.065;
  const corner = height * 0.17;
  const step = (width - border) / costs.length;
  const commands: CustomCardFaceCommand[] = [
    buildFacePath({
      path: buildChamferedPath({ ...box, topRight: corner, bottomRight: corner }),
      fill: customCardFacePalette.ink,
    }),
  ];
  for (const [index, cost] of costs.entries()) {
    const left = x + border + index * step;
    const colors = getCustomCardFrameColors(cost.colors);
    const stripe = (step - border) / colors.length;
    const cut = index === costs.length - 1 ? Math.min(stripe, corner - border / 2) : 0;
    for (const [position, color] of colors.entries()) {
      commands.push(
        buildFacePath({
          path: buildChamferedPath({
            x: left + position * stripe,
            y: y + border,
            width: step - border - position * stripe,
            height: height - 2 * border,
            topRight: cut,
            bottomRight: cut,
          }),
          fill: customCardFrameFills[color],
        }),
      );
    }
    const size = Math.min(height * 0.75, (step - border) * (cost.memoryCost >= 10 ? 0.86 : 1));
    const ink = getTemplateInk(colors);
    commands.push(
      buildFaceText({
        text: String(cost.memoryCost),
        x: left + (step - border) / 2,
        y: getCenteredBaseline({ centerY: y + height / 2, size }),
        font: getTemplateFont({ family: "numbers", size }),
        ...ink,
        ...(ink.stroke ? { strokeWidth: size * 0.14 } : {}),
      }),
    );
  }
  return commands;
}
