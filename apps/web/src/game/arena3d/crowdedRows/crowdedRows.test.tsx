// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it } from "vitest";
import { crowdedRowsPreference } from "@/game/arena3d/crowdedRows/crowdedRowsPreference";
import { ArenaBoardSettings } from "@/game/screen/layout/ArenaBoardSettings";
import { I18nProvider } from "@/i18n/I18nProvider";

beforeEach(() => {
  localStorage.clear();
  crowdedRowsPreference.setWrapped(true);
});
afterEach(cleanup);

it("wraps crowded 3D rows until the player turns it off", () => {
  render(
    <I18nProvider>
      <ArenaBoardSettings />
    </I18nProvider>,
  );
  const control = screen.getByRole("switch", { name: /^Wrap crowded rows \(3D board\)/ });
  expect(control.getAttribute("aria-checked")).toBe("true");

  fireEvent.click(control);

  expect(control.getAttribute("aria-checked")).toBe("false");
  expect(crowdedRowsPreference.isWrapped()).toBe(false);
  expect(localStorage.getItem("aegis.arena-3d.wrap-crowded-rows")).toBe("false");
});
