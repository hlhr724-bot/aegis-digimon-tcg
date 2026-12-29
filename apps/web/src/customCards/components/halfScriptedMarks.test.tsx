// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { HalfScriptedList } from "@/customCards/components/HalfScriptedList";
import { ScriptModeBadge } from "@/customCards/components/ScriptModeBadge";
import { I18nProvider } from "@/i18n";

const sentences = { printedOnly: ["Smile.", "Wave."] };

afterEach(cleanup);

describe("half-scripted card marks", () => {
  it("counts the printed-only sentences next to the scripted badge", () => {
    render(<ScriptModeBadge isScripted sentences={sentences} />, { wrapper: I18nProvider });
    expect(screen.getByText("Scripted")).toBeTruthy();
    expect(screen.getByText("Printed only: 2")).toBeTruthy();
  });

  it("lists the sentences that never run", () => {
    render(<HalfScriptedList sentences={sentences} />, { wrapper: I18nProvider });
    expect(screen.getByText("Printed only: this never runs in a match")).toBeTruthy();
    expect(screen.getAllByRole("listitem").map(({ textContent }) => textContent)).toEqual(["Smile.", "Wave."]);
  });

  it("adds nothing to a card without such sentences", () => {
    const { container } = render(<HalfScriptedList />, { wrapper: I18nProvider });
    expect(container.textContent).toBe("");
  });
});
