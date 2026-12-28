import { useEffect, useRef } from "react";
import { drawGrandEntrancePixels } from "@/game/grandEntrance/drawGrandEntrancePixels";
import { getGrandEntrancePixelFrame } from "@/game/grandEntrance/getGrandEntrancePixelFrame";

const WIDTH = 300;
const HEIGHT = 420;

type GrandEntrancePixelsProps = { build: number; resolve: number; light: string };

export function GrandEntrancePixels({ build, resolve, light }: GrandEntrancePixelsProps) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    const card = canvas.current?.parentElement;
    if (!context || !card) {
      return;
    }
    const art = card.querySelector("img");
    const mosaic = document.createElement("canvas");
    const startedAt = performance.now();
    let request = requestAnimationFrame(function draw(now) {
      const elapsed = now - startedAt;
      const frame = getGrandEntrancePixelFrame({ elapsed, build, resolve });
      drawGrandEntrancePixels({ context, mosaic, art, frame, light });
      card.style.setProperty("--grand-line", `${frame.line * 100}%`);
      card.style.setProperty("--grand-rendered", `${frame.rendered * 100}%`);
      if (elapsed < build + resolve) {
        request = requestAnimationFrame(draw);
      }
    });
    return () => {
      cancelAnimationFrame(request);
      card.style.removeProperty("--grand-line");
      card.style.removeProperty("--grand-rendered");
    };
  }, [build, resolve, light]);

  return <canvas ref={canvas} className="grand-entrance__pixels" width={WIDTH} height={HEIGHT} />;
}
