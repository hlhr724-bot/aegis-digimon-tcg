// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { dropZoneAt } from "./dropZones";

function addDropArea(target: string, rect: [number, number, number, number], armed = false) {
  const element = document.createElement("div");
  element.setAttribute("data-drop", target);
  if (armed) element.setAttribute("data-drag-intent", "breeding");
  vi.spyOn(element, "getBoundingClientRect").mockReturnValue(new DOMRect(...rect));
  document.body.append(element);
}

afterEach(() => document.body.replaceChildren());

it("answers over the eggs beside an armed raising slot and nowhere near an idle one", () => {
  addDropArea("breeding-you", [52, 600, 60, 84], true);
  expect(dropZoneAt(20, 640)?.target).toBe("breeding-you");
  document.body.replaceChildren();
  addDropArea("breeding-you", [52, 600, 60, 84]);
  expect(dropZoneAt(20, 640)).toBeNull();
});

it("keeps a battle area Digimon above the armed raising slot's reach", () => {
  addDropArea("battle-you", [0, 300, 384, 290]);
  addDropArea("perm-you", [40, 490, 72, 100]);
  addDropArea("breeding-you", [52, 600, 60, 84], true);
  expect(dropZoneAt(70, 588)?.target).toBe("perm-you");
  expect(dropZoneAt(20, 588)?.target).toBe("breeding-you");
  expect(dropZoneAt(300, 500)?.target).toBe("battle-you");
});

it("lets an open hand cover the raising slot it overlaps", () => {
  document.body.toggleAttribute("data-hand-enlarged", true);
  addDropArea("breeding-you", [52, 600, 60, 84], true);
  addDropArea("hand-you", [0, 610, 384, 140]);
  expect(dropZoneAt(80, 640)?.target).toBe("hand-you");
  expect(dropZoneAt(80, 605)?.target).toBe("breeding-you");
  document.body.toggleAttribute("data-hand-enlarged", false);
});
