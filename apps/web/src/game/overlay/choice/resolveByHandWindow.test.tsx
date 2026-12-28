// @vitest-environment jsdom
import type { DecisionResponse } from "@aegis/shared";
import { byHandTools } from "@aegis/shared/customCards/byHandTools";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DecisionOverlay } from "@/game/overlay/choice/DecisionOverlay";
import { I18nContext } from "@/i18n/I18nContext";
import { byHandWindowEn } from "@/i18n/byHandWindow.en";
import { translator } from "@/i18n";

const SENTENCE = "[On Play] Sing a song.";

function openWindow(locale: "en" | "de") {
  const onRespond = vi.fn<(response: DecisionResponse) => void>();
  render(
    <I18nContext.Provider value={{ locale, t: translator(locale), setLocale: () => undefined }}>
      <DecisionOverlay
        request={{
          decisionId: "by-hand",
          seat: 0,
          kind: "chooseOption",
          promptText: "",
          sourceCardId: "BT1-009",
          options: {
            choices: ["Done", ...byHandTools.map(({ label }) => label)],
            declineIndex: 0,
            selectionContext: "resolveByHand",
            effectText: SENTENCE,
          },
        }}
        sourceCardId="BT1-009"
        candidates={[]}
        picks={[]}
        onTogglePick={vi.fn<(instanceId: string) => void>()}
        onRespond={onRespond}
      />
    </I18nContext.Provider>,
  );
  return onRespond;
}

afterEach(cleanup);

describe("the window for a sentence resolved by hand", () => {
  it("shows the sentence and every tool, and sends the chosen tool and Done", () => {
    const onRespond = openWindow("en");
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("heading", { name: "Resolve this sentence by hand" })).toBeTruthy();
    expect(dialog.textContent).toContain("Sing a song.");
    const tools = within(within(dialog).getByRole("group", { name: "Tools" })).getAllByRole("button");
    expect(tools.map(({ textContent }) => textContent)).toEqual(byHandTools.map(({ label }) => label));
    fireEvent.click(tools[1]!);
    expect(onRespond).toHaveBeenLastCalledWith({ kind: "chooseOption", optionIndex: 2 });
    fireEvent.click(within(dialog).getByRole("button", { name: "Done" }));
    expect(onRespond).toHaveBeenLastCalledWith({ kind: "chooseOption", optionIndex: 0 });
  });

  it("names the tools in the player's language", () => {
    openWindow("de");
    expect(screen.getByRole("button", { name: "1 Karte ziehen" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Fertig" })).toBeTruthy();
  });

  it("has a translation key for every tool", () => {
    const labels = Object.entries(byHandWindowEn).flatMap(([key, label]) =>
      key.startsWith("byHandTool.") ? [label] : [],
    );
    expect(new Set(labels)).toEqual(new Set<string>(byHandTools.map(({ label }) => label)));
  });
});
