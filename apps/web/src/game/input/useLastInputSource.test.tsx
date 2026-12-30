import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { InputSource } from "@aegis/shared/protocol/InputSource";
import { useLastInputSource } from "@/game/input/useLastInputSource";

let source: ReturnType<typeof useLastInputSource>;

function TestControl() {
  source = useLastInputSource();
  return <button>End turn</button>;
}

afterEach(cleanup);

it("has no source before the player uses an input", () => {
  render(<TestControl />);
  expect(source.current).toBeUndefined();
});

it.each([InputSource.MOUSE.value, InputSource.TOUCH.value, InputSource.PEN.value])(
  "reports a %s press",
  (pointerType) => {
    render(<TestControl />);
    const press = new Event("pointerdown", { bubbles: true });
    Object.defineProperty(press, "pointerType", { value: pointerType });
    fireEvent(screen.getByRole("button"), press);
    expect(source.current).toBe(pointerType);
  },
);

it("reports the keyboard even when a later listener stops the key", () => {
  render(<TestControl />);
  const stopKey = (event: KeyboardEvent) => event.stopImmediatePropagation();
  window.addEventListener("keydown", stopKey, true);
  fireEvent.keyDown(screen.getByRole("button"), { key: "Enter" });
  window.removeEventListener("keydown", stopKey, true);
  expect(source.current).toBe(InputSource.KEYBOARD.value);
});
