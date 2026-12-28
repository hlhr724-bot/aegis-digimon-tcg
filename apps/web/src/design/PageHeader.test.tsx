// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PageHeader } from "@/design/PageHeader";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("the page header", () => {
  it("names the page and switches between its tabs", () => {
    const onTabChange = vi.fn<(value: "match" | "ranked") => void>();
    render(
      <PageHeader
        title="Play"
        tabs={[
          { value: "match", label: "Match" },
          { value: "ranked", label: "Ranked" },
        ]}
        activeTab="match"
        onTabChange={onTabChange}
      />,
    );

    expect(screen.getByRole("heading", { name: "Play" })).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Match" }).getAttribute("aria-selected")).toBe("true");
    fireEvent.click(screen.getByRole("tab", { name: "Ranked" }));
    expect(onTabChange).toHaveBeenCalledWith("ranked");
  });

  it("scrolls the tab bar to the active tab", () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      return this.role === "tablist" ? new DOMRect(0, 0, 200, 44) : new DOMRect(300, 0, 40, 44);
    });
    render(<PageHeader title="Community" tabs={[{ value: "ideas", label: "Ideas" }]} activeTab="ideas" />);
    expect(screen.getByRole("tablist").scrollLeft).toBe(220);
  });
});
