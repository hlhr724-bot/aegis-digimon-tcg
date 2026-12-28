// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppLink } from "@/design/AppLink";

afterEach(cleanup);

describe("AppLink", () => {
  it("opens the screen without a page load and leaves modified clicks to the browser", () => {
    const onOpen = vi.fn<() => void>();
    render(
      <AppLink href="/decks" onOpen={onOpen}>
        Decks
      </AppLink>,
    );
    const link = screen.getByRole("link", { name: "Decks" });
    expect(link.getAttribute("href")).toBe("/decks");
    expect(fireEvent.click(link)).toBe(false);
    expect(onOpen).toHaveBeenCalledOnce();

    link.addEventListener("click", (event) => event.preventDefault(), { once: true });
    fireEvent.click(link, { metaKey: true });
    expect(onOpen).toHaveBeenCalledOnce();
  });
});
