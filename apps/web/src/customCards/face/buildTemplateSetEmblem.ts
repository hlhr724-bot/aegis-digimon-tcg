import { buildFacePath } from "@/customCards/face/buildFacePath";
import { buildSetGlyphPath } from "@/customCards/face/buildSetGlyphPath";
import type { CustomCardFaceCommand, FaceBox } from "@/customCards/face/CustomCardFaceCommand";
import { CustomCardFaceCommandKind } from "@/customCards/face/CustomCardFaceCommandKind";
import { customCardFacePalette } from "@/customCards/face/customCardFacePalette";
import { getTemplateBox } from "@/customCards/face/getTemplateBox";

type Params = { isArtShown: boolean; box: FaceBox; setName: string; glyphColors: { top: string; bottom: string } };

const GLYPH_SHARE = 0.72;

export function buildTemplateSetEmblem({ box, setName, glyphColors, isArtShown }: Params): CustomCardFaceCommand[] {
  const window = getTemplateBox(box);
  if (isArtShown) {
    return [{ kind: CustomCardFaceCommandKind.IMAGE.value, ...window, isInherited: true }];
  }
  const size = window.height * GLYPH_SHARE;
  const glyph = {
    seed: setName,
    x: window.x + (window.width - size) / 2,
    y: window.y + (window.height - size) / 2,
    size,
  };
  return [
    { kind: CustomCardFaceCommandKind.RECT.value, ...window, fill: customCardFacePalette.ink },
    buildFacePath({ path: buildSetGlyphPath({ ...glyph, half: "top" }), fill: glyphColors.top }),
    buildFacePath({ path: buildSetGlyphPath({ ...glyph, half: "bottom" }), fill: glyphColors.bottom }),
  ];
}
