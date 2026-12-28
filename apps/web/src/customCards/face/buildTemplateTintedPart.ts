import { buildTemplatePart, type TemplatePartCorners } from "@/customCards/face/buildTemplatePart";
import type { CustomCardFaceCommand, FaceBox } from "@/customCards/face/CustomCardFaceCommand";
import type { CustomCardFrameColor } from "@/customCards/face/CustomCardFrameColor";
import { customCardFrameFills } from "@/customCards/face/customCardFrameFills";

type Params = { box: FaceBox; colors: readonly CustomCardFrameColor[]; corners?: TemplatePartCorners };

export function buildTemplateTintedPart({ box, colors, corners = {} }: Params): CustomCardFaceCommand[] {
  const width = box.width / colors.length;
  return colors.map((color, index) => {
    const isFirst = index === 0;
    const isLast = index === colors.length - 1;
    return buildTemplatePart({
      box: { ...box, x: box.x + index * width, width },
      fill: customCardFrameFills[color],
      corners: {
        topLeft: isFirst ? corners.topLeft : 0,
        bottomLeft: isFirst ? corners.bottomLeft : 0,
        topRight: isLast ? corners.topRight : 0,
        bottomRight: isLast ? corners.bottomRight : 0,
      },
    });
  });
}
