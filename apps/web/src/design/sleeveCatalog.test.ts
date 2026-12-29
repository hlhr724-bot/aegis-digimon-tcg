import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { cardSleeveById, EGG_SLEEVES } from "@/design/sleeve";

const publicDir = join(dirname(fileURLToPath(import.meta.url)), "../../public");

describe("card sleeve catalog", () => {
  it("matches each bundled sleeve image to exactly one catalog entry", () => {
    const images = readdirSync(join(publicDir, "sleeves"))
      .filter((file) => file.endsWith(".webp"))
      .map((file) => `/sleeves/${file}`);
    const sources = EGG_SLEEVES.flatMap(({ src }) => (src ? [src] : []));

    expect(sources.sort()).toEqual(images.sort());
  });

  it("names Official Card Sleeves 03 after their series while keeping saved ids", () => {
    expect(
      ["official-03-adventure", "official-03-chronicle", "official-03-generations", "official-03-ghost-game"].map(
        (id) => [cardSleeveById(id).label, cardSleeveById(id).src],
      ),
    ).toEqual([
      ["Time Stranger: Protagonists", "/sleeves/official-03-time-stranger-protagonists.webp"],
      ["Time Stranger: Inori and Aegiomon", "/sleeves/official-03-time-stranger-inori-aegiomon.webp"],
      ["Data Squad", "/sleeves/official-03-data-squad.webp"],
      ["Beatbreak", "/sleeves/official-03-beatbreak.webp"],
    ]);
  });
});
