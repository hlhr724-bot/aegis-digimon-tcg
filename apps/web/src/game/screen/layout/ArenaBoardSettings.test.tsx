import { arenaAppearancePreference } from "@/design/arenaAppearance/arenaAppearancePreference";
import { ArenaAppearanceControls } from "@/design/arenaAppearance/ArenaAppearanceControls";
import { setTamerGroupingEnabled } from "@/design/tamerGrouping/setTamerGroupingEnabled";
import { cardViewer3dPreference } from "@/game/overlay/viewer/cardViewer3d/cardViewer3dPreference";
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { I18nProvider } from "../../../i18n";
import { isAutoHatchEnabled, setAutoHatchEnabled } from "../../autoHatch";
import { ArenaBoardSettings } from "./ArenaBoardSettings";
import { ArenaGameplaySettings } from "@/game/screen/layout/ArenaGameplaySettings";

afterEach(cleanup);

it("offers auto hatch disabled by default and applies the match setting", () => {
  localStorage.setItem("aegis.locale", "en");
  setAutoHatchEnabled(false);
  render(
    <I18nProvider>
      <ArenaGameplaySettings />
    </I18nProvider>,
  );
  const toggle = screen.getByRole("switch", { name: /^Auto hatch/ });
  expect(toggle.getAttribute("aria-checked")).toBe("false");
  fireEvent.click(toggle);
  expect(toggle.getAttribute("aria-checked")).toBe("true");
  expect(isAutoHatchEnabled()).toBe(true);
  expect(localStorage.getItem("aegis.breeding.auto-hatch")).toBe("true");
  fireEvent.click(toggle);
  expect(isAutoHatchEnabled()).toBe(false);
});

it("allows disabling identical Tamer grouping during a match and persists the choice", () => {
  localStorage.setItem("aegis.locale", "en");
  setTamerGroupingEnabled(true);
  render(
    <I18nProvider>
      <ArenaBoardSettings />
    </I18nProvider>,
  );
  const toggle = screen.getByRole("switch", { name: /^Group identical Tamers/ });
  expect(toggle.getAttribute("aria-checked")).toBe("true");
  fireEvent.click(toggle);
  expect(toggle.getAttribute("aria-checked")).toBe("false");
  expect(localStorage.getItem("aegis.field.group-tamers")).toBe("false");
  setTamerGroupingEnabled(true);
});

it("keeps the move buttons off until the player turns them on and remembers the choice", () => {
  localStorage.setItem("aegis.locale", "en");
  render(
    <I18nProvider>
      <ArenaBoardSettings />
    </I18nProvider>,
  );
  const toggle = screen.getByRole("switch", { name: /^Move left and Move right buttons/ });
  expect(toggle.getAttribute("aria-checked")).toBe("false");
  fireEvent.click(toggle);
  expect(toggle.getAttribute("aria-checked")).toBe("true");
  expect(localStorage.getItem("aegis.field-order.move-buttons")).toBe("true");
  fireEvent.click(toggle);
});

it("shares and resets board appearance and both memory marker colors", () => {
  arenaAppearancePreference.resetAppearance();
  render(
    <I18nProvider>
      <ArenaBoardSettings />
      <ArenaAppearanceControls />
    </I18nProvider>,
  );
  const alignments = screen.getAllByRole<HTMLSelectElement>("combobox", { name: "Field card alignment" });
  expect(alignments[0]!.value).toBe("center");
  fireEvent.change(alignments[0]!, { target: { value: "right" } });
  expect(alignments[1]!.value).toBe("right");
  const scales = screen.getAllByRole("combobox", { name: "Board and controls size" });
  fireEvent.change(scales[0]!, { target: { value: "larger" } });
  expect((scales[1] as HTMLSelectElement).value).toBe("larger");
  const transparencies = screen.getAllByRole("combobox", { name: "Effect window transparency" });
  fireEvent.change(transparencies[1]!, { target: { value: "clear" } });
  expect((transparencies[0] as HTMLSelectElement).value).toBe("clear");
  const yours = screen
    .getAllByRole("group", { name: "Your turn" })
    .map((group) => within(group).getByLabelText<HTMLInputElement>("Custom"));
  const opponents = screen
    .getAllByRole("group", { name: "Opponent's turn" })
    .map((group) => within(group).getByLabelText<HTMLInputElement>("Custom"));
  fireEvent.change(yours[0]!, { target: { value: "#012345" } });
  fireEvent.change(opponents[1]!, { target: { value: "#fedcba" } });
  expect(yours[1]!.value).toBe("#012345");
  expect(opponents[0]!.value).toBe("#fedcba");
  expect(JSON.parse(localStorage.getItem("aegis.arena-appearance")!)).toEqual({
    memoryColors: { you: "#012345", opp: "#fedcba" },
    alignment: "right",
    scale: "larger",
    transparency: "clear",
  });
  expect(document.documentElement.style.getPropertyValue("--arena-ui-scale")).toBe("1.3");
  fireEvent.click(screen.getAllByRole("button", { name: "Reset board appearance" })[0]!);
  expect(yours[1]!.value).toBe("#2563eb");
  expect(opponents[0]!.value).toBe("#ffc342");
  expect(alignments[1]!.value).toBe("center");
  expect((scales[1] as HTMLSelectElement).value).toBe("default");
  expect((transparencies[0] as HTMLSelectElement).value).toBe("opaque");
});

it("selects marker presets independently and only saves complete custom hex colors", () => {
  arenaAppearancePreference.resetAppearance();
  render(
    <I18nProvider>
      <ArenaAppearanceControls />
    </I18nProvider>,
  );
  const yours = within(screen.getByRole("group", { name: "Your turn" }));
  const opponents = within(screen.getByRole("group", { name: "Opponent's turn" }));
  expect(yours.getAllByRole("radio")).toHaveLength(7);
  expect(yours.getByRole("radio", { name: "Blue", checked: true })).toBeDefined();
  const green = yours.getByRole<HTMLInputElement>("radio", { name: "Green" });
  fireEvent.click(green);
  expect(green.checked).toBe(true);
  const picker = yours.getByLabelText<HTMLInputElement>("Custom");
  expect(picker.value).toBe(green.value);
  const hex = yours.getByRole<HTMLInputElement>("textbox", { name: "HEX" });
  fireEvent.change(hex, { target: { value: "#aBc" } });
  expect(arenaAppearancePreference.getAppearance().memoryColors.you).toBe(green.value);
  fireEvent.blur(hex);
  expect(hex.value.toLowerCase()).toBe(green.value);
  fireEvent.change(hex, { target: { value: "17AB9B" } });
  expect(picker.value).toBe("#17ab9b");
  expect(yours.queryByRole("radio", { checked: true })).toBeNull();
  expect(opponents.getByRole("radio", { name: "Yellow", checked: true })).toBeDefined();
  fireEvent.change(picker, { target: { value: "#123abc" } });
  expect(hex.value.toLowerCase()).toBe("#123abc");
  fireEvent.click(screen.getByRole("button", { name: "Reset board appearance" }));
  expect(yours.getByRole("radio", { name: "Blue", checked: true })).toBeDefined();
  expect(hex.value.toLowerCase()).toBe("#2563eb");
});

it("shows enlarged cards in 3D by default and lets the player turn it off during a match", () => {
  localStorage.setItem("aegis.locale", "en");
  cardViewer3dPreference.setEnabled(true);
  render(
    <I18nProvider>
      <ArenaBoardSettings />
    </I18nProvider>,
  );
  const toggle = screen.getByRole("switch", { name: /^3D card view/ });
  expect(toggle.getAttribute("aria-checked")).toBe("true");
  fireEvent.click(toggle);
  expect(toggle.getAttribute("aria-checked")).toBe("false");
  expect(cardViewer3dPreference.isEnabled()).toBe(false);
  expect(localStorage.getItem("aegis.card-viewer-3d")).toBe("false");
  cardViewer3dPreference.setEnabled(true);
});
