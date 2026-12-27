import type { CSSProperties } from "react";
import type { ColorName } from "@/design/theme";
import { burstPalette } from "@/game/showcases";
import "@/game/style/grandEntrance.css";

export function GrandEntrance({ color }: { color: ColorName }) {
  const { edge } = burstPalette("evolve", color);
  return (
    <span className="grand-entrance" aria-hidden="true" style={{ "--grand-entrance-light": edge } as CSSProperties}>
      <span className="grand-entrance__shade" />
      <span className="grand-entrance__beams" />
      <span className="grand-entrance__pillar" />
      <span className="grand-entrance__ring" />
      <span className="grand-entrance__ring grand-entrance__ring--late" />
    </span>
  );
}
