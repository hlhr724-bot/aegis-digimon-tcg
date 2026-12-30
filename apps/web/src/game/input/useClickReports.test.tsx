import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MAX_REPORTED_CLICKS, type ClickReport } from "@aegis/shared/protocol/ClickReport";
import { PRESENTATION_CHANNEL } from "@aegis/shared/protocol/presentation";
import { useClickReports } from "@/game/input/useClickReports";
import { useLastInputSource } from "@/game/input/useLastInputSource";
import type { AegisRoom } from "@/net/client";

const send = vi.fn<(channel: string, report: ClickReport) => void>();
const connection = { isOpen: true };
const room = { connection, send, state: { rollbackRevision: 0 } } as unknown as AegisRoom;

function TestMatch({ enabled = true }: { enabled?: boolean }) {
  const lastInputSource = useLastInputSource();
  useClickReports({ room, enabled, lastInputSource, locale: "en" });
  return (
    <>
      <button className="game-end-turn-orb game-end-turn-orb--covered" disabled>
        <span>End turn</span>
      </button>
      <button className="attack">Attack</button>
      <button className="profile" aria-label="Private Player Name" />
      <div role="button" className="game-permanent" data-drop="perm-you" data-id="perm-3" aria-label="Agumon" />
      <textarea className="chat" aria-label="chat" defaultValue="private message" />
    </>
  );
}

function press(element: Element, releasedOn = element) {
  const init = { bubbles: true, button: 0, clientX: 10.4, clientY: 20 };
  const down = new MouseEvent("pointerdown", init);
  const up = new MouseEvent("pointerup", init);
  for (const event of [down, up]) {
    Object.defineProperties(event, { pointerType: { value: "mouse" }, isPrimary: { value: true } });
  }
  document.elementFromPoint = () => releasedOn;
  fireEvent(element, down);
  fireEvent(releasedOn, up);
}

function readReports(): ClickReport[] {
  act(() => void vi.advanceTimersByTime(1_000));
  for (const [channel] of send.mock.calls) {
    expect(channel).toBe(PRESENTATION_CHANNEL);
  }
  return send.mock.calls.map(([, report]) => report);
}

beforeEach(() => {
  vi.useFakeTimers();
  send.mockClear();
  connection.isOpen = true;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("reports the button a player pressed, where, and with what", () => {
  render(<TestMatch />);
  press(screen.getByText("End turn"));
  expect(readReports()).toEqual([
    {
      rollbackRevision: 0,
      viewport: [window.innerWidth, window.innerHeight],
      clicks: [
        {
          ageMs: 1_000,
          target: "button.game-end-turn-orb game.endTurn disabled",
          source: "mouse",
          x: 10,
          y: 20,
        },
      ],
    },
  ]);
});

it("names a button by its match text when other pages use the same word", () => {
  render(<TestMatch />);
  press(screen.getByRole("button", { name: "Attack" }));
  expect(readReports()[0]!.clicks[0]!.target).toBe("button.attack overlay.attack");
});

it("reports where a drag ended", () => {
  render(<TestMatch />);
  press(screen.getByRole("button", { name: "Agumon" }), screen.getByText("End turn"));
  expect(readReports()[0]!.clicks).toMatchObject([
    { target: "div.game-permanent perm-you perm-3", releasedOn: "button.game-end-turn-orb game.endTurn disabled" },
  ]);
});

it("reports a keyboard press but never what the player types", () => {
  render(<TestMatch />);
  fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" });
  fireEvent.keyDown(screen.getByRole("button", { name: "Agumon" }), { key: "a" });
  fireEvent.keyDown(screen.getByRole("button", { name: "Agumon" }), { key: "Enter" });
  expect(readReports()[0]!.clicks).toEqual([
    { ageMs: 1_000, target: "div.game-permanent perm-you perm-3", source: "keyboard" },
  ]);
});

it("leaves out player names and chat text", () => {
  render(<TestMatch />);
  press(screen.getByRole("button", { name: "Private Player Name" }));
  press(screen.getByRole("textbox"));
  expect(readReports()[0]!.clicks.map((click) => click.target)).toEqual(["button.profile", "textarea.chat"]);
});

it("keeps the latest clicks while the connection is down and sends them once it is back", () => {
  connection.isOpen = false;
  render(<TestMatch />);
  for (let index = 0; index <= MAX_REPORTED_CLICKS; index++) {
    press(screen.getByText("End turn"));
  }
  expect(readReports()).toEqual([]);
  connection.isOpen = true;
  expect(readReports().map((report) => report.clicks.length)).toEqual([MAX_REPORTED_CLICKS]);
});

it("reports nothing for a spectator", () => {
  render(<TestMatch enabled={false} />);
  press(screen.getByText("End turn"));
  expect(readReports()).toEqual([]);
});
