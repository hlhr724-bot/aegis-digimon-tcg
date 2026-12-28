/* Dragging a card, from the press that might become one to the release that sends an
   intent.

   The pointer is left to the browser until `move` decides between a sideways swipe —
   which is how the hand scrolls on touch — and a real drag. Claiming it up front
   (preventDefault plus capture) would kill the native pan, so both are deferred until
   the gesture is known. A press that never moves is a tap, and the click the browser
   sends after it is swallowed: a sheet opened under the finger would otherwise be
   dismissed, or the card behind it zoomed, by that same click.

   `dragRef` shadows the drag state because the window listeners are registered once and
   would otherwise close over the first render's value. */

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { Permanent } from "@aegis/shared";
import { canAttackWith } from "../../boardModel";
import { pressGesture, swallowNextClick } from "../../pressGesture";
import { dropZoneAt } from "../dropZones";
import { DragKind } from "../enums";
import { createDragPointer } from "./createDragPointer";
import type { DragState, DropZoneHit } from "../types";
import type { HandEntry } from "../../piece";

type Params = { manual?: boolean };

function isOtherPointer(drag: DragState | null, event: PointerEvent): boolean {
  return drag?.pointerId !== undefined && event.pointerId !== drag.pointerId;
}

export function useDragPlumbing({ manual = false }: Params = {}) {
  const dragRef = useRef<DragState | null>(null);
  const [drag, setDragState] = useState<DragState | null>(null);
  const [pointer] = useState(createDragPointer);
  const setDrag = (d: DragState | null) => {
    dragRef.current = d;
    if (d) pointer.set(d.x, d.y);
    setDragState(d);
  };
  const moveDrag = (d: DragState) => {
    dragRef.current = d;
    pointer.set(d.x, d.y);
  };
  /** Assigned every render, so the listeners below reach the current handlers. */
  const handleTapRef = useRef<((d: DragState) => void) | null>(null);
  const handleDropRef = useRef<((d: DragState, cx: number, cy: number) => void) | null>(null);
  /** Live legality: a pending press may inspect any card, but a legal game action or local hand reorder may drag. */
  const canDragRef = useRef<((d: DragState) => boolean) | null>(null);
  // The drop area the pointer is currently over, so the ghost can carry the name
  // of the game action or local reorder that release would perform.
  const [dragHover, setDragHover] = useState<DropZoneHit | null>(null);
  const dragHoverRef = useRef<DropZoneHit | null>(null);
  const updateDragHover = (hit: DropZoneHit | null) => {
    const current = dragHoverRef.current;
    if (current?.target === hit?.target && current?.id === hit?.id && current?.beforeDigimonId === hit?.beforeDigimonId)
      return;
    dragHoverRef.current = hit;
    setDragHover(hit);
  };
  const revokedRef = useRef(false);
  const revokeDrag = () => {
    revokedRef.current = dragRef.current?.started === true;
    setDrag(null);
    updateDragHover(null);
  };

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d || isOtherPointer(d, e)) return;
      // `deferred` is set for every non-mouse pointer, so it also says which slop applies.
      const gesture = pressGesture({
        dx: e.clientX - d.ox,
        dy: e.clientY - d.oy,
        touch: d.deferred === true,
        // Respect any vertical panning explicitly enabled by a scroll surface.
        // A tap still opens actions; a pan must not declare an attack.
        panY: !!d.capture && (getComputedStyle(d.capture).touchAction?.includes("pan-y") ?? false),
      });
      if (!d.started && gesture === "press") {
        moveDrag({ ...d, x: e.clientX, y: e.clientY });
        return;
      }
      if (!d.started && gesture === "scroll") {
        setDrag(null);
        updateDragHover(null);
        return;
      }
      if (canDragRef.current?.(d) !== true) {
        revokeDrag();
        return;
      }
      if (!d.started) {
        e.preventDefault();
        d.capture?.setPointerCapture?.(e.pointerId);
      }
      if (d.started) moveDrag({ ...d, x: e.clientX, y: e.clientY });
      else setDrag({ ...d, x: e.clientX, y: e.clientY, started: true });
      const hit = dropZoneAt(e.clientX, e.clientY);
      updateDragHover(hit ?? null);
    };
    const up = (e: PointerEvent) => {
      const d = dragRef.current;
      if (isOtherPointer(d, e)) return;
      if (d) {
        if (d.started) {
          swallowNextClick();
          if (canDragRef.current?.(d) === true) handleDropRef.current?.(d, e.clientX, e.clientY);
        } else {
          swallowNextClick();
          handleTapRef.current?.(d);
        }
      } else if (revokedRef.current) {
        swallowNextClick();
      }
      revokedRef.current = false;
      setDrag(null);
      updateDragHover(null);
    };
    const cancel = (e: PointerEvent) => {
      if (isOtherPointer(dragRef.current, e)) return;
      revokedRef.current = false;
      setDrag(null);
      updateDragHover(null);
    };
    const preventPanDuringDrag = (event: TouchEvent) => {
      const current = dragRef.current;
      if (current?.deferred && current.started && event.cancelable) {
        event.preventDefault();
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("touchmove", preventPanDuringDrag, { passive: false });
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("touchmove", preventPanDuringDrag);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A patch can revoke an action while the pointer stands still above the board.
  useEffect(() => {
    if (dragRef.current?.started && canDragRef.current?.(dragRef.current) !== true) {
      revokeDrag();
    }
  });

  /** The index is a position in the hand the viewer can see, so the entry is resolved there. */
  function startHandDrag(index: number, entry: HandEntry | undefined, e: ReactPointerEvent, origin = e.currentTarget) {
    if (!entry) return;
    const deferred = e.pointerType !== "mouse";
    const pending: DragState = {
      kind: DragKind.Play,
      index,
      instanceId: entry.instanceId,
      cardId: entry.cardId,
      artId: entry.artId,
      x: e.clientX,
      y: e.clientY,
      ox: e.clientX,
      oy: e.clientY,
      started: false,
      deferred,
      capture: origin,
      pointerId: e.pointerId,
    };
    if (!deferred && canDragRef.current?.(pending) === true) {
      e.preventDefault();
      origin.setPointerCapture?.(e.pointerId);
    }
    setDrag(pending);
  }

  function startPermDrag(perm: Permanent, e: ReactPointerEvent) {
    const deferred = e.pointerType !== "mouse";
    const pending: DragState = {
      kind: DragKind.Attack,
      permanentId: perm.permanentId,
      cardId: perm.topCard?.cardId ?? "",
      artId: perm.topCard?.artId,
      x: e.clientX,
      y: e.clientY,
      ox: e.clientX,
      oy: e.clientY,
      started: false,
      deferred,
      capture: e.currentTarget,
      pointerId: e.pointerId,
    };
    const canReorder = e.button === 0 && canDragRef.current?.(pending) === true;
    if (!manual && !canAttackWith(perm) && !canReorder) return;
    if (!deferred) {
      e.preventDefault();
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    setDrag(pending);
  }

  const cancelDrag = () => {
    setDrag(null);
    updateDragHover(null);
  };

  return {
    drag,
    dragPointer: pointer,
    dragHover,
    handleTapRef,
    handleDropRef,
    canDragRef,
    startHandDrag,
    startPermDrag,
    cancelDrag,
  };
}
