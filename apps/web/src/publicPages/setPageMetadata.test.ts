// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { setPageMetadata } from "@/publicPages/setPageMetadata";

function getCanonicals(): (string | null)[] {
  return [...document.head.querySelectorAll('link[rel="canonical"]')].map((link) => link.getAttribute("href"));
}

describe("page metadata", () => {
  beforeEach(() => {
    document.head.innerHTML = '<title>Old</title><meta name="description" content="Old">';
  });

  it("follows the current screen with one canonical address", () => {
    setPageMetadata({ path: "/collection" });
    expect(document.title).toBe("Digimon TCG Card List and Search | Aegis");
    expect(document.head.querySelector('meta[name="description"]')?.getAttribute("content")).toContain("Search");
    setPageMetadata({ path: "/tournaments" });
    expect(getCanonicals()).toEqual(["https://aegis-digi.online/tournaments"]);
  });

  it("uses the site name on screens without a public description", () => {
    setPageMetadata({ path: "/community/decks/deck-1" });
    expect(document.title).toBe("Aegis");
    expect(getCanonicals()).toEqual(["https://aegis-digi.online/community/decks/deck-1"]);
  });
});
