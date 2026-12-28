// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Permanent, CardInstance } from "@aegis/shared";
import type { PointerEvent as ReactPointerEvent } from "react";
import { useDragPlumbing } from "./useDragPlumbing";

afterEach(cleanup);
it.each(
  ["BT12-092", "AD1-021", "BT21-086", "BT13-095", "BT17-087", "BT4-092", "ST24-13"].flatMap((cardId) =>
    ["mouse", "touch"].map((pointerType) => ({ cardId, pointerType })),
  ),
)(
  "GitHub bugs #5036/#5032/#5020 permit attack input for transformed $cardId ($pointerType)",
  ({ cardId, pointerType }) => {
    const perm = new Permanent();
    perm.permanentId = "marcus";
    perm.topCard = new CardInstance();
    perm.topCard.cardId = cardId;
    perm.canAttackPlayer = true;
    const { result } = renderHook(useDragPlumbing);
    const target = document.createElement("div");
    act(() =>
      result.current.startPermDrag(perm, {
        pointerType,
        clientX: 20,
        clientY: 30,
        currentTarget: target,
        preventDefault: vi.fn(),
      } as unknown as ReactPointerEvent),
    );
    expect(result.current.drag).toMatchObject({ kind: "attack", permanentId: "marcus" });
  },
);
it("keeps ordinary Tamers and server-prohibited Digimon from opening attack input", () => {
  for (const cardId of ["BT12-092", "BT1-009"]) {
    const perm = new Permanent();
    perm.topCard = new CardInstance();
    perm.topCard.cardId = cardId;
    const { result, unmount } = renderHook(useDragPlumbing);
    act(() =>
      result.current.startPermDrag(perm, {
        pointerType: "touch",
        clientX: 0,
        clientY: 0,
        currentTarget: document.createElement("div"),
        preventDefault: vi.fn(),
      } as unknown as ReactPointerEvent),
    );
    expect(result.current.drag).toBeNull();
    unmount();
  }
});
it("follows the pointer without re-rendering the board on every move", () => {
  const perm = new Permanent();
  perm.permanentId = "attacker";
  perm.topCard = new CardInstance();
  perm.topCard.cardId = "BT1-009";
  perm.canAttackPlayer = true;
  let renders = 0;
  const { result } = renderHook(() => {
    renders += 1;
    return useDragPlumbing();
  });
  result.current.canDragRef.current = () => true;
  act(() =>
    result.current.startPermDrag(perm, {
      pointerType: "touch",
      clientX: 100,
      clientY: 100,
      currentTarget: document.createElement("div"),
      preventDefault: vi.fn<() => void>(),
    } as unknown as ReactPointerEvent),
  );
  const move = (clientX: number, clientY: number) =>
    act(() => {
      window.dispatchEvent(new MouseEvent("pointermove", { clientX, clientY }));
    });
  const afterPress = renders;
  move(101, 101);
  expect(renders).toBe(afterPress);
  expect(result.current.dragPointer.get()).toEqual({ x: 101, y: 101 });
  move(100, 200);
  expect(result.current.drag).toMatchObject({ kind: "attack", started: true });
  const afterStart = renders;
  move(110, 220);
  move(120, 240);
  expect(renders).toBe(afterStart);
  expect(result.current.dragPointer.get()).toEqual({ x: 120, y: 240 });
});

it("preserves a touch drag toward raising when the finger turns sideways", () => {
  const { result } = renderHook(useDragPlumbing);
  const origin = document.createElement("div");
  const handleDrop = vi.fn<(drag: NonNullable<typeof result.current.drag>, x: number, y: number) => void>();
  result.current.canDragRef.current = () => true;
  result.current.handleDropRef.current = handleDrop;
  act(() => {
    result.current.startHandDrag(
      0,
      {
        instanceId: "rookie",
        cardId: "BT1-009",
        activatableEffectsJson: "[]",
        playableFromHand: true,
        projectedPlayCost: 3,
        digivolveTargetPermanentIds: ["raising"],
        linkTargetPermanentIds: [],
      },
      { pointerType: "touch", clientX: 200, clientY: 300 } as ReactPointerEvent,
      origin,
    );
  });
  const touchMove = () => {
    const event = new Event("touchmove", { cancelable: true });
    window.dispatchEvent(event);
    return event;
  };
  expect(touchMove().defaultPrevented).toBe(false);
  act(() => {
    window.dispatchEvent(new MouseEvent("pointermove", { clientX: 200, clientY: 275 }));
  });
  expect(result.current.drag?.started).toBe(true);
  expect(touchMove().defaultPrevented).toBe(true);
  act(() => {
    window.dispatchEvent(new MouseEvent("pointerup", { clientX: 50, clientY: 275 }));
  });
  expect(handleDrop).toHaveBeenCalledWith(expect.objectContaining({ instanceId: "rookie" }), 50, 275);
  expect(touchMove().defaultPrevented).toBe(false);
});

function startStartedAttackDrag(pointerId: number) {
  const perm = new Permanent();
  perm.permanentId = "attacker";
  perm.topCard = new CardInstance();
  perm.topCard.cardId = "BT1-009";
  perm.canAttackPlayer = true;
  const hook = renderHook(useDragPlumbing);
  const handleDrop = vi.fn<(drag: NonNullable<typeof hook.result.current.drag>, x: number, y: number) => void>();
  hook.result.current.canDragRef.current = () => true;
  hook.result.current.handleDropRef.current = handleDrop;
  act(() =>
    hook.result.current.startPermDrag(perm, {
      pointerType: "touch",
      pointerId,
      clientX: 100,
      clientY: 100,
      currentTarget: document.createElement("div"),
      preventDefault: vi.fn<() => void>(),
    } as unknown as ReactPointerEvent),
  );
  dispatchPointer("pointermove", { pointerId, clientX: 100, clientY: 200 });
  expect(hook.result.current.drag?.started).toBe(true);
  return { ...hook, handleDrop };
}

function dispatchPointer(type: string, init: { pointerId: number; clientX: number; clientY: number }) {
  const event = new MouseEvent(type, init);
  Object.defineProperty(event, "pointerId", { value: init.pointerId });
  act(() => {
    window.dispatchEvent(event);
  });
}

it("lets only the finger that started a drag finish it", () => {
  const { result, handleDrop } = startStartedAttackDrag(1);

  dispatchPointer("pointerup", { pointerId: 2, clientX: 10, clientY: 10 });

  expect(handleDrop).not.toHaveBeenCalled();
  expect(result.current.drag?.started).toBe(true);

  dispatchPointer("pointerup", { pointerId: 1, clientX: 120, clientY: 240 });

  expect(handleDrop).toHaveBeenCalledWith(expect.objectContaining({ permanentId: "attacker" }), 120, 240);
});

it("swallows the click of a release after the game revoked the drag", () => {
  const { result, rerender } = startStartedAttackDrag(1);
  result.current.canDragRef.current = () => false;
  rerender();
  expect(result.current.drag).toBeNull();

  dispatchPointer("pointerup", { pointerId: 1, clientX: 100, clientY: 200 });
  const click = new MouseEvent("click", { bubbles: true, cancelable: true });
  document.body.dispatchEvent(click);

  expect(click.defaultPrevented).toBe(true);
});
