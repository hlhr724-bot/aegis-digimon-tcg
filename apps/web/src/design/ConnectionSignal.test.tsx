// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { I18nProvider } from "@/i18n/I18nProvider";
import { createLatencyStore } from "@/net/createLatencyStore";
import { ConnectionSignal } from "@/design/ConnectionSignal";

afterEach(cleanup);

function litBars(): number {
  return screen.getByTestId("connection-signal").querySelectorAll("i[data-lit]").length;
}

it("shows live latency and warns when it is poor", () => {
  const latency = createLatencyStore();
  latency.set(80);
  render(
    <I18nProvider>
      <ConnectionSignal connected latency={latency} />
    </I18nProvider>,
  );
  expect(screen.getByRole("img", { name: "Excellent connection · 80 ms" })).toBeTruthy();
  expect(litBars()).toBe(4);
  act(() => latency.set(450));
  expect(screen.getByRole("img", { name: "Fair connection · 450 ms" })).toBeTruthy();
  expect(litBars()).toBe(2);
  act(() => latency.set(1_400));
  expect(
    screen.getByRole("img", {
      name: "Poor connection · 1400 ms. Unstable connection. Your actions may arrive late.",
    }),
  ).toBeTruthy();
  expect(litBars()).toBe(1);
});

it("stays hidden before the first measurement and shows a drop after it", () => {
  const latency = createLatencyStore();
  const signal = (connected: boolean) => (
    <I18nProvider>
      <ConnectionSignal connected={connected} latency={latency} />
    </I18nProvider>
  );
  const { rerender } = render(signal(true));
  expect(screen.queryByTestId("connection-signal")).toBeNull();
  act(() => latency.set(120));
  rerender(signal(false));
  expect(screen.getByRole("img", { name: "Disconnected" })).toBeTruthy();
  expect(litBars()).toBe(0);
});

it("opens and closes the latency details with a tap", () => {
  const latency = createLatencyStore();
  latency.set(80);
  render(
    <I18nProvider>
      <ConnectionSignal connected latency={latency} />
    </I18nProvider>,
  );
  const signal = screen.getByTestId("connection-signal");
  const tap = () => {
    fireEvent.pointerDown(signal, { pointerType: "touch" });
    fireEvent.pointerUp(signal, { pointerType: "touch" });
    fireEvent.click(signal);
  };
  tap();
  expect(screen.getByRole("tooltip").textContent).toContain("80 ms");
  tap();
  expect(screen.queryByRole("tooltip")).toBeNull();
});
