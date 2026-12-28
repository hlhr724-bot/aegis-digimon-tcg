// @vitest-environment jsdom
import { CustomCardArtMode } from "@aegis/shared/customCards/CustomCardArtMode";
import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { CardColor, CardKind } from "@aegis/shared/schema/enums";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CustomCardFacePreview } from "@/customCards/face/CustomCardFacePreview";
import { stubCanvasEncoder } from "@/customCards/face/testkit/stubCanvasEncoder";

const facts: CustomCardFacts = {
  name: "Fathomon",
  kind: CardKind.Option,
  colors: [CardColor.Blue],
  evoCosts: [],
  attributes: [],
  types: [],
};

beforeEach(() => {
  stubCanvasEncoder({ getSize: () => 1 });
  Object.defineProperty(document, "fonts", { configurable: true, value: { load: async () => [] } });
  vi.spyOn(HTMLCanvasElement.prototype, "clientWidth", "get").mockReturnValue(360);
  vi.stubGlobal("devicePixelRatio", 2);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private readonly report: () => void) {}
      observe() {
        this.report();
      }
      disconnect() {}
    },
  );
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(document, "fonts");
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("draws at device resolution and reports the text overflows once per change", async () => {
  const onOverflowsChange = vi.fn();
  const props = { setName: "Tidebreak", setCode: "TBR", cardNumber: 6, artMode: CustomCardArtMode.NONE.value };
  const longFacts = { ...facts, effectText: "word ".repeat(2000) };
  const view = render(<CustomCardFacePreview {...props} facts={longFacts} onOverflowsChange={onOverflowsChange} />);
  const canvas = screen.getByRole<HTMLCanvasElement>("img", { name: "Fathomon TBR-006" });
  await waitFor(() => expect(onOverflowsChange).toHaveBeenLastCalledWith(["effectText"]));
  expect([canvas.width, canvas.height]).toEqual([720, 1008]);

  view.rerender(<CustomCardFacePreview {...props} facts={facts} onOverflowsChange={onOverflowsChange} />);
  await waitFor(() => expect(onOverflowsChange).toHaveBeenLastCalledWith([]));
  expect(onOverflowsChange).toHaveBeenCalledTimes(2);
});
