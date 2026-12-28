import type { GrandEntrancePixelFrame } from "@/game/grandEntrance/getGrandEntrancePixelFrame";

const LAYERS = [
  { columns: 30, reach: 0.3 },
  { columns: 60, reach: 0.12 },
] as const;
const LINE = 3;
const HALO = 14;

type DrawGrandEntrancePixelsParams = {
  context: CanvasRenderingContext2D;
  mosaic: HTMLCanvasElement;
  art: HTMLImageElement | null;
  frame: GrandEntrancePixelFrame;
  light: string;
};

function noise(column: number, row: number): number {
  let value = column * 374761393 + row * 668265263;
  value = (value ^ (value >>> 13)) * 1274126177;
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
}

export function drawGrandEntrancePixels({ context, mosaic, art, frame, light }: DrawGrandEntrancePixelsParams): void {
  const { width, height } = context.canvas;
  const line = frame.line * height;
  const loaded = !!art && art.complete && art.naturalWidth > 0;
  context.clearRect(0, 0, width, height);
  if (frame.rendered > 0) {
    context.save();
    context.beginPath();
    context.rect(0, line, width, height - line);
    context.clip();
    context.imageSmoothingEnabled = false;
    for (const { columns, reach } of LAYERS) {
      const cell = width / columns;
      const rows = Math.round(height / cell);
      const last = Math.min(rows, Math.ceil((line + reach * height) / cell));
      if (loaded) {
        mosaic.width = columns;
        mosaic.height = rows;
        mosaic.getContext("2d")?.drawImage(art, 0, 0, columns, rows);
      }
      for (let row = Math.floor(line / cell); row < last; row += 1) {
        const distance = ((row + 0.5) * cell - line) / (reach * height);
        for (let column = 0; column < columns; column += 1) {
          if (noise(column + columns, row) < distance) {
            continue;
          }
          if (loaded) {
            context.drawImage(mosaic, column, row, 1, 1, column * cell, row * cell, cell, cell);
          } else {
            context.globalAlpha = 0.35 + 0.65 * noise(row, column);
            context.fillStyle = light;
            context.fillRect(column * cell, row * cell, cell, cell);
            context.globalAlpha = 1;
          }
        }
      }
    }
    context.restore();
  }
  context.fillStyle = light;
  context.globalAlpha = 0.5;
  context.fillRect(0, line - HALO / 2, width, HALO);
  context.globalAlpha = 1;
  context.fillStyle = "#fff";
  context.fillRect(0, line - LINE / 2, width, LINE);
}
