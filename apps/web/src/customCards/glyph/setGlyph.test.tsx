import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { SetGlyph } from "@/customCards/glyph/SetGlyph";

afterEach(cleanup);

it("draws the set symbol again when the icon image does not load", () => {
  const { container, rerender } = render(<SetGlyph name="Tidebreak" colors={[]} iconImageHash={"a".repeat(64)} />);
  expect(container.querySelector("svg")).toBeNull();
  fireEvent.error(container.querySelector("img")!);
  expect(container.querySelector("img")).toBeNull();
  expect(container.querySelector("svg")).toBeTruthy();
  rerender(<SetGlyph name="Tidebreak" colors={[]} iconImageHash={"b".repeat(64)} />);
  expect(container.querySelector("img")).toBeTruthy();
});
