import type { DropTarget } from "../dragIntents";
import type { DropZoneHit } from "./types";
import { findFieldSlot } from "@/game/fieldOrder/findFieldSlot";

/** Draw around the printed card; the permanent wrapper stays the interaction target. */
export function permanentVisualElement(element: HTMLElement): HTMLElement {
  return element.querySelector<HTMLElement>(".game-card-enter > [data-state]") ?? element;
}

const ARMED_BREEDING_REACH = { left: 56, top: 16, right: 16, bottom: 12 };

function dropAreaAt(element: Element, cx: number, cy: number): number | null {
  const { left, top, right, bottom, width, height } = element.getBoundingClientRect();
  if (cx >= left && cx <= right && cy >= top && cy <= bottom) return width * height;
  if (element.getAttribute("data-drop") !== "breeding-you" || !element.hasAttribute("data-drag-intent")) return null;
  const reach = ARMED_BREEDING_REACH;
  if (cx < left - reach.left || cx > right + reach.right || cy < top - reach.top || cy > bottom + reach.bottom)
    return null;
  return (width + reach.left + reach.right) * (height + reach.top + reach.bottom);
}

/**
 * The drop area under a point — the smallest one, so a permanent inside the
 * battle row wins over the row itself. The same lookup answers "what would this
 * drop do" while the card is still in the air and "what did it do" on release.
 */
export function dropZoneAt(cx: number, cy: number): DropZoneHit | null {
  let zone: Element | null = null;
  let bestArea = Infinity;
  document.querySelectorAll("[data-drop]").forEach((candidate) => {
    const ownArea = dropAreaAt(candidate, cx, cy);
    if (ownArea === null) return;
    const area = candidate.matches('[data-hand-enlarged] [data-drop="hand-you"]') ? 0 : ownArea;
    if (area >= bestArea) return;
    if (candidate.getAttribute("data-drop") === "hand-you") {
      const scroller = candidate.closest<HTMLElement>(".game-hand-scroller");
      if (scroller && getComputedStyle(scroller).display !== "contents") {
        const visible = scroller.getBoundingClientRect();
        if (cx < visible.left || cx > visible.right || cy < visible.top || cy > visible.bottom) return;
      }
    }
    bestArea = area;
    zone = candidate;
  });
  if (!zone) return null;
  const element = zone as Element;
  const target = element.getAttribute("data-drop");
  if (!target) return null;
  if (target === "hand-you") {
    const before = [...element.querySelectorAll<HTMLElement>("[data-hand-instance-id]")].find((card) => {
      const rect = card.getBoundingClientRect();
      return cx < rect.left + rect.width / 2;
    });
    return { target, id: before?.dataset.handInstanceId };
  }
  return {
    target: target as DropTarget,
    id: element.getAttribute("data-id") ?? undefined,
    beforeDigimonId: findFieldSlot({ zone: element, x: cx, y: cy }),
  };
}
