import { CustomCardArtMode } from "@aegis/shared/customCards/CustomCardArtMode";
import { CardColor, CardKind } from "@aegis/shared/schema/enums";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CustomCardFaceCommandKind } from "@/customCards/face/CustomCardFaceCommandKind";
import { layoutLoadedCardFace } from "@/customCards/face/layoutLoadedCardFace";

const fetchLayer = vi.fn<(url: string) => Promise<Response>>();

function layout(name: string) {
  return layoutLoadedCardFace({
    facts: { name, kind: CardKind.Option, colors: [CardColor.Red], evoCosts: [], attributes: [], types: [] },
    setName: "Tidebreak Relay",
    setCode: "TBR",
    cardNumber: 6,
    artMode: CustomCardArtMode.NONE.value,
    measureText: ({ text }) => text.length * 50,
  });
}

beforeEach(() => {
  vi.stubGlobal("fetch", fetchLayer);
  vi.stubGlobal(
    "createImageBitmap",
    vi.fn<() => Promise<object>>(async () => ({ width: 10, height: 10 })),
  );
});

afterEach(() => vi.unstubAllGlobals());

it("draws its own frame when one layer fails, then loads the template once and reuses it", async () => {
  fetchLayer.mockImplementation(async (url) => new Response(null, { status: url.includes("name-red") ? 404 : 200 }));
  const failed = await layout("Tidal Cannon");
  expect(failed.frameLayers).toBeUndefined();
  expect(failed.commands.some((command) => command.kind === CustomCardFaceCommandKind.LAYER.value)).toBe(false);
  expect(JSON.stringify(failed.commands)).toContain("Tidal Cannon");

  fetchLayer.mockClear().mockImplementation(async () => new Response(null, { status: 200 }));
  const loaded = await layout("Tidal Cannon");
  expect(fetchLayer.mock.calls).toEqual([["/custom-cards/frame/name-red.webp"]]);
  expect(loaded.frameLayers?.has("security-red")).toBe(true);

  fetchLayer.mockClear();
  await layout("Tidal Cannon X");
  expect(fetchLayer).not.toHaveBeenCalled();
});
