import { buildSetGlyphCells } from "@/customCards/glyph/buildSetGlyphCells";

type Params = { seed: string; half: "top" | "bottom"; x: number; y: number; size: number };

const GRID_SIZE = 6;
const HALF_GRID_SIZE = 3;

export function buildSetGlyphPath({ seed, half, x, y, size }: Params): string {
  const cells = buildSetGlyphCells(seed);
  const cell = size / GRID_SIZE;
  const firstRow = half === "top" ? 0 : HALF_GRID_SIZE;
  let path = "";
  for (let row = firstRow; row < firstRow + HALF_GRID_SIZE; row += 1) {
    for (let column = 0; column < GRID_SIZE; column += 1) {
      const side = Math.min(column, GRID_SIZE - 1 - column);
      if (cells[row * HALF_GRID_SIZE + side]) {
        path += `M${x + column * cell} ${y + row * cell}h${cell}v${cell}h${-cell}z`;
      }
    }
  }
  return path;
}
