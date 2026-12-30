// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { Seat } from "@aegis/shared";
import type { SeatNames } from "@/game/log/SeatNames";
import { SecurityScenes } from "@/game/screen/layout/SecurityScenes";
import type { ZoneShowcase as ZoneShowcaseModel } from "@/game/showcases";
import { I18nProvider } from "@/i18n/I18nProvider";

type RenderArrivalParams = {
  seat: Seat;
  kind: ZoneShowcaseModel["kind"];
  playerNames?: SeatNames;
};

function renderArrival({ seat, kind, playerNames }: RenderArrivalParams) {
  render(
    <I18nProvider>
      <SecurityScenes
        securityBreak={null}
        securityClash={null}
        securityBranch={null}
        optionBranch={null}
        zoneShowcase={{ key: 1, cardId: "BT1-010", seat, mine: seat === 0, kind, color: "Red" }}
        revealShowcase={null}
        compact={false}
        playerNames={playerNames}
      />
    </I18nProvider>,
  );
  return screen.getByTestId("zone-showcase").querySelector("figcaption")?.textContent;
}

afterEach(() => cleanup());

describe("arrival caption", () => {
  it.each([
    { seat: 0, kind: "play", caption: "Tai played Agumon" },
    { seat: 1, kind: "play", caption: "Matt played Agumon" },
    { seat: 0, kind: "digivolve", caption: "Tai digivolved into Agumon" },
    { seat: 1, kind: "digivolve", caption: "Matt digivolved into Agumon" },
  ] as const)("tells a viewer '$caption'", ({ seat, kind, caption }) => {
    expect(renderArrival({ seat, kind, playerNames: { 0: "Tai", 1: "Matt" } })).toBe(caption);
  });

  it.each([
    { seat: 0, kind: "play", caption: "You played Agumon" },
    { seat: 1, kind: "play", caption: "Opponent played Agumon" },
    { seat: 0, kind: "digivolve", caption: "You digivolved into Agumon" },
    { seat: 1, kind: "digivolve", caption: "Opponent digivolved into Agumon" },
  ] as const)("tells a player '$caption'", ({ seat, kind, caption }) => {
    expect(renderArrival({ seat, kind })).toBe(caption);
  });
});
