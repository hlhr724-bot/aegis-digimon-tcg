// @vitest-environment jsdom
import { Blob as NodeBlob } from "node:buffer";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CustomCardImageProblem } from "@/customCards/face/CustomCardImageProblem";
import { normalizeCustomArtImage } from "@/customCards/face/normalizeCustomArtImage";
import { stubCanvasEncoder } from "@/customCards/face/testkit/stubCanvasEncoder";

const PNG_BYTES = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a];
const JPEG_BYTES = [0xff, 0xd8, 0xff, 0xe0];

const createFile = (bytes: number[], type = "image/png") => new Blob([new Uint8Array(bytes)], { type });

function stubDecoder(image: { width: number; height: number }) {
  const close = vi.fn();
  const decode = vi.fn(async () => ({ ...image, close }));
  vi.stubGlobal("createImageBitmap", decode);
  return { decode, close };
}

beforeEach(() => {
  vi.stubGlobal("Blob", NodeBlob);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("custom art normalization", () => {
  it("limits the longest side, keeps the shape, and honors orientation", async () => {
    const encoded = stubCanvasEncoder({ getSize: () => 1000 });
    const { decode, close } = stubDecoder({ width: 4096, height: 2048 });
    const file = createFile(JPEG_BYTES, "image/jpeg");
    const blob = await normalizeCustomArtImage({ file });
    expect(encoded).toEqual([{ width: customCardLimits.artMaxSide, height: 512, quality: 0.92 }]);
    expect(blob.type).toBe("image/jpeg");
    expect(decode).toHaveBeenCalledWith(file, { imageOrientation: "from-image" });
    expect(close).toHaveBeenCalledOnce();
  });

  it("does not enlarge a small image", async () => {
    const encoded = stubCanvasEncoder({ getSize: () => 1000 });
    stubDecoder({ width: 300, height: 420 });
    await normalizeCustomArtImage({ file: createFile(PNG_BYTES) });
    expect(encoded[0]).toMatchObject({ width: 300, height: 420 });
  });

  it("lowers the quality until the image fits", async () => {
    const encoded = stubCanvasEncoder({ getSize: (quality) => Math.round(quality * 200 * 1024) });
    stubDecoder({ width: 800, height: 800 });
    const blob = await normalizeCustomArtImage({ file: createFile(PNG_BYTES) });
    expect(blob.size).toBeLessThanOrEqual(customCardLimits.imageMaxBytes);
    expect(encoded.map(({ quality }) => quality)).toEqual([0.92, 0.86, 0.8, 0.73]);
  });

  it("refuses an image that stays above the limit", async () => {
    stubCanvasEncoder({ getSize: () => customCardLimits.imageMaxBytes + 1 });
    const { close } = stubDecoder({ width: 800, height: 800 });
    await expect(normalizeCustomArtImage({ file: createFile(PNG_BYTES) })).rejects.toMatchObject({
      reason: CustomCardImageProblem.TOO_LARGE.value,
    });
    expect(close).toHaveBeenCalledOnce();
  });

  it("refuses a file whose content is not PNG or JPEG, whatever type it claims", async () => {
    const { decode } = stubDecoder({ width: 10, height: 10 });
    await expect(
      normalizeCustomArtImage({ file: createFile([0x47, 0x49, 0x46, 0x38], "image/png") }),
    ).rejects.toMatchObject({ reason: CustomCardImageProblem.UNSUPPORTED_TYPE.value });
    expect(decode).not.toHaveBeenCalled();
  });

  it("refuses a file that the browser cannot decode", async () => {
    vi.stubGlobal("createImageBitmap", vi.fn().mockRejectedValue(new Error("broken")));
    await expect(normalizeCustomArtImage({ file: createFile(PNG_BYTES) })).rejects.toMatchObject({
      reason: CustomCardImageProblem.UNREADABLE.value,
    });
  });
});
