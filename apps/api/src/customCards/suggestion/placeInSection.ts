import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";

type Params = { piece: ScriptPiece; section: CustomTextSection };

export function placeInSection({ piece, section }: Params): ScriptPiece {
  const isInherited = section === CustomTextSection.INHERITED.value;
  return {
    ...piece,
    effects: piece.effects.map(({ isInherited: _, effectKey: __, ...effect }) => ({
      ...effect,
      ...(isInherited && { isInherited }),
    })),
  };
}
