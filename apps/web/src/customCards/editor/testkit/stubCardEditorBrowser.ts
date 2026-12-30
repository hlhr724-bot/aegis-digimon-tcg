import { Blob as NodeBlob } from "node:buffer";
import { vi } from "vitest";
import { stubCanvasEncoder } from "@/customCards/face/testkit/stubCanvasEncoder";

export function stubCardEditorBrowser(): void {
  stubCanvasEncoder({ getSize: () => 1_000 });
  Object.defineProperty(document, "fonts", { configurable: true, value: { load: async () => [] } });
  vi.stubGlobal("Blob", NodeBlob);
  vi.stubGlobal(
    "createImageBitmap",
    vi.fn(async () => ({ width: 40, height: 40, close: () => undefined })),
  );
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  URL.createObjectURL = () => "blob:card-art";
  URL.revokeObjectURL = () => undefined;
}
