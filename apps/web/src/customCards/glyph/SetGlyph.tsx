import { useState, type CSSProperties } from "react";
import type { CardColor } from "@aegis/shared/schema/enums";
import { getCustomImageUrl } from "@/customCards/api/getCustomImageUrl";
import { COLORS, colorKey, type ColorName } from "@/design/theme";
import { buildSetGlyphCells } from "@/customCards/glyph/buildSetGlyphCells";
import type { SetGlyphSize } from "@/customCards/glyph/SetGlyphSize";
import "@/customCards/glyph/setGlyph.css";

type Props = {
  name: string;
  colors: readonly CardColor[];
  iconImageHash?: string | null;
  size?: SetGlyphSize;
  label?: string;
};

const GRID_SIZE = 6;
const HALF_GRID_SIZE = 3;

const BASE_SHARE: Record<ColorName, number> = {
  Red: 62,
  Blue: 58,
  Yellow: 70,
  Green: 65,
  White: 45,
  Black: 55,
  Purple: 58,
  Neutral: 55,
};

function getBrightColor(color: CardColor | undefined): string {
  const key = color === undefined ? "White" : colorKey(color);
  return `color-mix(in srgb, ${COLORS[key].base} ${BASE_SHARE[key]}%, white)`;
}

function buildHalfPath(cells: readonly boolean[], firstRow: number): string {
  let path = "";
  for (let row = firstRow; row < firstRow + HALF_GRID_SIZE; row += 1) {
    for (let column = 0; column < GRID_SIZE; column += 1) {
      const side = Math.min(column, GRID_SIZE - 1 - column);
      if (cells[row * HALF_GRID_SIZE + side]) {
        path += `M${column} ${row}h1v1h-1z`;
      }
    }
  }
  return path;
}

export function SetGlyph({ name, colors, iconImageHash, size = "medium", label }: Props) {
  const [failedHash, setFailedHash] = useState<string>();
  const cells = buildSetGlyphCells(name);
  const style = {
    "--cc-glyph-top": getBrightColor(colors[0]),
    "--cc-glyph-bottom": getBrightColor(colors[1] ?? colors[0]),
  } as CSSProperties;
  return (
    <span
      className="cc-set-glyph"
      data-size={size}
      style={style}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {iconImageHash && iconImageHash !== failedHash ? (
        <img
          src={getCustomImageUrl(iconImageHash)}
          alt=""
          loading="lazy"
          onError={() => setFailedHash(iconImageHash)}
        />
      ) : (
        <svg viewBox={`0 0 ${GRID_SIZE} ${GRID_SIZE}`} shapeRendering="crispEdges" aria-hidden="true">
          <path className="cc-set-glyph__top" d={buildHalfPath(cells, 0)} />
          <path className="cc-set-glyph__bottom" d={buildHalfPath(cells, HALF_GRID_SIZE)} />
        </svg>
      )}
    </span>
  );
}
