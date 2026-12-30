import { vi } from "vitest";

type Params = { getSize: (quality: number) => number | null };

export function stubCanvasEncoder({ getSize }: Params) {
  const encoded: { width: number; height: number; quality: number }[] = [];
  const context = new Proxy(
    {},
    {
      get: (_, property) => {
        if (property === "measureText") {
          return (text: string) => ({ width: text.length * 50 });
        }
        return () => ({ addColorStop: () => undefined });
      },
      set: () => true,
    },
  );
  vi.stubGlobal(
    "Path2D",
    vi.fn<() => object>(function createPath() {
      return {};
    }),
  );
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(
    function (this: HTMLCanvasElement, done, type, quality) {
      encoded.push({ width: this.width, height: this.height, quality: Number(quality) });
      const size = getSize(Number(quality));
      done(size === null ? null : new Blob([new Uint8Array(size)], { type }));
    },
  );
  return encoded;
}
