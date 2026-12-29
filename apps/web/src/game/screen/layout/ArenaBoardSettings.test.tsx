import { arenaAppearancePreference } from "@/design/arenaAppearance/arenaAppearancePreference";
import { ArenaAppearanceControls } from "@/design/arenaAppearance/ArenaAppearanceControls";
import { setTamerGroupingEnabled } from "@/design/tamerGrouping/setTamerGroupingEnabled";
import { cardViewer3dPreference } from "@/game/overlay/viewer/cardViewer3d/cardViewer3dPreference";
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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
  const yours = screen.getAllByLabelText<HTMLInputElement>("Your turn");
  const opponents = screen.getAllByLabelText<HTMLInputElement>("Opponent's turn");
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
  expect(yours[1]!.value).toBe("#53d9ff");
  expect(opponents[0]!.value).toBe("#ff9066");
  expect(alignments[1]!.value).toBe("center");
  expect((scales[1] as HTMLSelectElement).value).toBe("default");
  expect((transparencies[0] as HTMLSelectElement).value).toBe("opaque");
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
