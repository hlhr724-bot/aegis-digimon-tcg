import { useEffect, useRef } from "react";
import { drawGrandEntrancePixels } from "@/game/grandEntrance/drawGrandEntrancePixels";
import { getGrandEntrancePixelFrame } from "@/game/grandEntrance/getGrandEntrancePixelFrame";

const WIDTH = 300;
const HEIGHT = 420;
const STEP_MS = 40;

type GrandEntrancePixelsProps = { build: number; resolve: number; light: string };

export function GrandEntrancePixels({ build, resolve, light }: GrandEntrancePixelsProps) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!canvas.current || !context) {
      return;
    }
    const art = canvas.current.parentElement?.querySelector("img") ?? null;
    const mosaic = document.createElement("canvas");
    const startedAt = performance.now();
    let shownStep = -1;
    let request = requestAnimationFrame(function draw(now) {
      const step = Math.floor((now - startedAt) / STEP_MS);
      if (step !== shownStep) {
        shownStep = step;
        const frame = getGrandEntrancePixelFrame({ elapsed: step * STEP_MS, build, resolve });
        drawGrandEntrancePixels({ context, mosaic, art, frame, light });
      }
      if (now - startedAt < build + resolve) {
        request = requestAnimationFrame(draw);
      }
    });
    return () => cancelAnimationFrame(request);
  }, [build, resolve, light]);

  return <canvas ref={canvas} className="grand-entrance__pixels" width={WIDTH} height={HEIGHT} />;
}
