import type { GrandEntrancePixelFrame } from "@/game/grandEntrance/getGrandEntrancePixelFrame";

const FRESH_SHARE = 0.2;
const SEAM = "rgb(4 8 18 / 45%)";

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
  const { columns, filled, scan } = frame;
  const cell = width / columns;
  const rows = Math.round(height / cell);
  const loaded = !!art && art.complete && art.naturalWidth > 0;
  context.clearRect(0, 0, width, height);
  if (loaded) {
    mosaic.width = columns;
    mosaic.height = rows;
    mosaic.getContext("2d")?.drawImage(art, 0, 0, columns, rows);
    context.imageSmoothingEnabled = false;
    context.drawImage(mosaic, 0, 0, width, height);
  }
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const order = 0.6 * (1 - (row + 0.5) / rows) + 0.4 * noise(column, row);
      const x = column * cell;
      const y = row * cell;
      if (order >= filled) {
        context.clearRect(x, y, cell, cell);
      } else if (filled < 1 && order >= filled - FRESH_SHARE) {
        context.fillStyle = "#fff";
        context.fillRect(x, y, cell, cell);
      } else if (!loaded) {
        context.globalAlpha = 0.35 + 0.65 * noise(row, column);
        context.fillStyle = light;
        context.fillRect(x, y, cell, cell);
        context.globalAlpha = 1;
      }
    }
  }
  context.fillStyle = SEAM;
  for (let column = 1; column < columns; column += 1) {
    context.fillRect(column * cell, 0, 1, height);
  }
  for (let row = 1; row < rows; row += 1) {
    context.fillRect(0, row * cell, width, 1);
  }
  if (scan > 0 && scan < 1) {
    context.fillStyle = "rgb(255 255 255 / 70%)";
    context.fillRect(0, Math.floor(scan * rows) * cell, width, cell);
  }
}
