import { expect, it } from "vitest";
import { isSecurityDepleted } from "@/game/match/present/isSecurityDepleted";
import { PlayerState, type Seat } from "@aegis/shared";

type Setup = {
  turnCount?: number;
  viewer?: number;
  opponent?: number;
  held?: readonly [Seat, number][];
  dealing?: readonly [Seat, number][];
};

function check({ turnCount = 3, viewer = 5, opponent = 5, held = [], dealing = [] }: Setup): boolean {
  return isSecurityDepleted({
    shownState: { turnCount },
    seats: {
      shownViewer: Object.assign(new PlayerState(), { securityCount: viewer }),
      shownOpponent: Object.assign(new PlayerState(), { securityCount: opponent }),
    },
    viewerSeat: 1,
    cues: { heldSecurityCounts: new Map(held), securityDealCounts: new Map(dealing) },
  });
}

it("reports an empty security stack for either player", () => {
  expect(check({})).toBe(false);
  expect(check({ viewer: 0 })).toBe(true);
  expect(check({ opponent: 0 })).toBe(true);
});

it("waits until the last security card has left the screen", () => {
  expect(check({ opponent: 0, held: [[0, 1]] })).toBe(false);
});

it("ignores the empty stacks before security is dealt", () => {
  expect(check({ turnCount: 0, viewer: 0, opponent: 0 })).toBe(false);
  expect(check({ viewer: 0, opponent: 0, dealing: [[0, 0]] })).toBe(false);
});
