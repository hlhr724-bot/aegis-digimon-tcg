// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n";
import { ChatBubble } from "@/game/chat/ChatBubble";
import type { ChatEntry } from "@/game/chat/useMatchChat";

const entry: ChatEntry = {
  id: 1,
  own: false,
  sender: { kind: "player", seat: 1 },
  message: { kind: "text", text: "Good luck" },
};
const bubble = () => document.querySelector(".match-chat-bubble");

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("waits for the opening hand choice to close, then shows for its full time", () => {
  const boardRef = { current: document.createElement("div") };
  const view = (held: boolean) => (
    <I18nProvider>
      <ChatBubble entry={entry} side="opponent" senderName="Bot" boardRef={boardRef} held={held} />
    </I18nProvider>
  );
  const { rerender } = render(view(true));
  act(() => vi.advanceTimersByTime(10_000));
  expect(bubble()).toBeNull();

  rerender(view(false));
  act(() => vi.advanceTimersByTime(100));
  expect(bubble()?.textContent).toBe("Good luck");

  act(() => vi.advanceTimersByTime(8000));
  expect(bubble()).toBeNull();
});
