import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { RankedConfig } from "@aegis/shared/ranked/RankedContracts";
import { useRankedConfig } from "@/ranked/useRankedConfig";

const beforeTurn: RankedConfig = { enabled: true, formats: ["standard"], bestOf: [1] };
const afterTurn: RankedConfig = { enabled: true, formats: ["standard", "pauper"], bestOf: [1, 3] };

function changeVisibility(state: DocumentVisibilityState) {
  vi.spyOn(document, "visibilityState", "get").mockReturnValue(state);
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("loads the ranked choices again only when the tab becomes visible and stops after unmount", async () => {
  const fetcher = vi.fn<typeof fetch>(async () => Response.json(beforeTurn));
  vi.stubGlobal("fetch", fetcher);
  const { result, unmount } = renderHook(() => useRankedConfig());
  await waitFor(() => expect(result.current).toEqual(beforeTurn));

  fetcher.mockImplementation(async () => Response.json(afterTurn));
  changeVisibility("hidden");
  expect(fetcher).toHaveBeenCalledOnce();
  changeVisibility("visible");
  await waitFor(() => expect(result.current).toEqual(afterTurn));

  unmount();
  changeVisibility("visible");
  expect(fetcher).toHaveBeenCalledTimes(2);
});

it("keeps the loaded ranked choices when a later request fails", async () => {
  const fetcher = vi.fn<typeof fetch>(async () => Response.json(beforeTurn));
  vi.stubGlobal("fetch", fetcher);
  const { result } = renderHook(() => useRankedConfig());
  await waitFor(() => expect(result.current).toEqual(beforeTurn));

  fetcher.mockRejectedValue(new Error("offline"));
  changeVisibility("visible");
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
  await act(async () => undefined);
  expect(result.current).toEqual(beforeTurn);
});

it("offers the new season's ranked choices while the tab stays visible", async () => {
  vi.useFakeTimers();
  const fetcher = vi.fn<typeof fetch>(async () => Response.json(beforeTurn));
  vi.stubGlobal("fetch", fetcher);
  const { result, unmount } = renderHook(() => useRankedConfig());
  await act(() => vi.advanceTimersByTimeAsync(0));
  expect(result.current).toEqual(beforeTurn);

  fetcher.mockImplementation(async () => Response.json(afterTurn));
  await act(() => vi.advanceTimersByTimeAsync(5 * 60_000));
  expect(result.current).toEqual(afterTurn);
  expect(fetcher).toHaveBeenCalledTimes(2);

  unmount();
  await vi.advanceTimersByTimeAsync(10 * 60_000);
  expect(fetcher).toHaveBeenCalledTimes(2);
});

it("does not reload the ranked choices on a timer while the tab is hidden", async () => {
  vi.useFakeTimers();
  const fetcher = vi.fn<typeof fetch>(async () => Response.json(beforeTurn));
  vi.stubGlobal("fetch", fetcher);
  renderHook(() => useRankedConfig());
  await act(() => vi.advanceTimersByTimeAsync(0));

  changeVisibility("hidden");
  await act(() => vi.advanceTimersByTimeAsync(10 * 60_000));
  expect(fetcher).toHaveBeenCalledOnce();
});
