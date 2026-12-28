// @vitest-environment jsdom
import { CustomCardArtMode } from "@aegis/shared/customCards/CustomCardArtMode";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { CardColor, CardKind } from "@aegis/shared/schema/enums";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CustomCardImageProblem } from "@/customCards/face/CustomCardImageProblem";
import { exportCustomCardFace } from "@/customCards/face/exportCustomCardFace";
import { stubCanvasEncoder } from "@/customCards/face/testkit/stubCanvasEncoder";

const input = {
  facts: {
    name: "Fathomon",
    kind: CardKind.Digimon,
    colors: [CardColor.Blue],
    level: 5,
    playCost: 7,
    dp: 7000,
    evoCosts: [],
    attributes: [],
    types: [],
  },
  setName: "Tidebreak Relay",
  setCode: "TBR",
  cardNumber: 6,
  artMode: CustomCardArtMode.FRAMED.value,
};

const loadFont = vi.fn();

beforeEach(() => {
  loadFont.mockReset().mockResolvedValue([]);
  Object.defineProperty(document, "fonts", { configurable: true, value: { load: loadFont } });
});

afterEach(() => {
  Reflect.deleteProperty(document, "fonts");
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("custom card face export", () => {
  it("returns the first quality step that fits at the exact face size", async () => {
    const encoded = stubCanvasEncoder({ getSize: (quality) => Math.round(quality * 180 * 1024) });
    const blob = await exportCustomCardFace(input);
    expect(blob.type).toBe(customCardLimits.faceMimeType);
    expect(blob.size).toBeLessThanOrEqual(customCardLimits.imageMaxBytes);
    expect(encoded).toEqual(
      [0.92, 0.86, 0.8].map((quality) => ({
        width: customCardLimits.faceWidth,
        height: customCardLimits.faceHeight,
        quality,
      })),
    );
  });

  it("fails with a reason when no quality step fits", async () => {
    stubCanvasEncoder({ getSize: () => customCardLimits.imageMaxBytes + 1 });
    await expect(exportCustomCardFace(input)).rejects.toMatchObject({ reason: CustomCardImageProblem.TOO_LARGE.value });
  });

  it("fails with a reason when the browser cannot encode the canvas", async () => {
    stubCanvasEncoder({ getSize: () => null });
    await expect(exportCustomCardFace(input)).rejects.toMatchObject({
      reason: CustomCardImageProblem.RENDER_FAILED.value,
    });
  });

  it("waits for the fonts before it encodes", async () => {
    const encoded = stubCanvasEncoder({ getSize: () => 1000 });
    let resolveFonts = (_: FontFace[]): void => undefined;
    loadFont.mockReturnValue(new Promise<FontFace[]>((resolve) => (resolveFonts = resolve)));
    const exporting = exportCustomCardFace(input);
    await Promise.resolve();
    expect(encoded).toEqual([]);
    resolveFonts([]);
    await exporting;
    expect(encoded).toHaveLength(1);
  });

  it("still exports when the frame images cannot be loaded", async () => {
    const encoded = stubCanvasEncoder({ getSize: () => 1000 });
    const fetchLayer = vi.fn<() => Promise<Response>>().mockResolvedValue(new Response(null, { status: 404 }));
    vi.stubGlobal("fetch", fetchLayer);
    await expect(exportCustomCardFace(input)).resolves.toMatchObject({ size: 1000 });
    expect(fetchLayer).toHaveBeenCalled();
    expect(encoded).toHaveLength(1);
  });

  it("fails when the art cannot be opened instead of exporting a card without it", async () => {
    stubCanvasEncoder({ getSize: () => 1000 });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 404 })));
    await expect(exportCustomCardFace({ ...input, art: "/missing.jpg" })).rejects.toMatchObject({
      reason: CustomCardImageProblem.UNREADABLE.value,
    });
  });
});
