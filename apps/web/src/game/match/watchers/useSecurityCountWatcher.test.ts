// @vitest-environment jsdom
import { cleanup, renderHook } from "@testing-library/react";
import { PlayerState } from "@aegis/shared/schema/PlayerState";
import { afterEach, expect, it, vi } from "vitest";
import { OpeningDealState } from "@/game/match/enums";
import { useSecurityCountWatcher } from "@/game/match/watchers/useSecurityCountWatcher";

afterEach(cleanup);

it("reports no security gain when the board turns to the other seat", () => {
  const [first, second] = [3, 5].map((securityCount) => Object.assign(new PlayerState(), { securityCount }));
  const launchSecurityGainFlight = vi.fn<Parameters<typeof useSecurityCountWatcher>[0]["launchSecurityGainFlight"]>();
  const narrate = vi.fn<Parameters<typeof useSecurityCountWatcher>[0]["narrate"]>();
  const props: Parameters<typeof useSecurityCountWatcher>[0] = {
    viewer: first,
    opponent: second,
    viewerSeat: 0,
    mulliganOpen: false,
    securityCountsRef: { current: null },
    openingSecurityDealRef: { current: OpeningDealState.Done },
    securityGrowthClaimedRef: { current: new Map() },
    stateVersion: 1,
    noticeSequenceRef: { current: 0 },
    lastBatchIdRef: { current: "batch" },
    growthNamedAhead: () => false,
    launchOpeningSecurityDeal: () => undefined,
    launchSecurityGainFlight,
    narrate,
  };
  const turned = { ...props, viewer: second, opponent: first, viewerSeat: 1 as const };
  const { rerender } = renderHook(useSecurityCountWatcher, { initialProps: props });

  rerender({ ...turned, stateVersion: 2 });
  rerender({ ...props, stateVersion: 3 });
  expect(launchSecurityGainFlight).not.toHaveBeenCalled();
  expect(narrate).not.toHaveBeenCalled();

  second!.securityCount = 6;
  rerender({ ...turned, stateVersion: 4 });
  expect(launchSecurityGainFlight.mock.calls).toEqual([[1]]);
  expect(narrate).toHaveBeenCalledTimes(1);
});
