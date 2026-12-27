// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import type { ZoneShowcase as ZoneShowcaseModel } from "@/game/showcases";
import { ZoneShowcase } from "@/game/ZoneShowcase";
import { I18nProvider } from "@/i18n/I18nProvider";

afterEach(cleanup);

it.each([
  { cardId: "ST1-08", description: "a level 5 Digimon", grand: false },
  { cardId: "ST1-11", description: "a level 6 Digimon", grand: true },
  { cardId: "BT5-086", description: "a level 7 Digimon", grand: true },
  { cardId: "ST1-12", description: "a Tamer", grand: false },
  { cardId: "ST1-16", description: "an Option", grand: false },
])("gives $description the stronger entrance: $grand", ({ cardId, grand }) => {
  for (const kind of ["play", "digivolve"] as const) {
    const showcase: ZoneShowcaseModel = { key: 1, cardId, seat: 0, mine: true, kind, color: "Red" };
    render(
      <I18nProvider>
        <ZoneShowcase showcase={showcase} />
      </I18nProvider>,
    );
    expect(screen.getByTestId("zone-showcase").querySelector(".grand-entrance") !== null).toBe(grand);
    cleanup();
  }
});
