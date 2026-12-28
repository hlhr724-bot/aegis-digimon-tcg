// @vitest-environment jsdom
import { ANIMATION_SPEED_CHANNEL } from "@aegis/shared/protocol/animationPause";
import { CardInstance } from "@aegis/shared/schema/CardInstance";
import { Phase } from "@aegis/shared/schema/enums";
import { GameState, PendingDecision } from "@aegis/shared/schema/GameState";
import { Permanent } from "@aegis/shared/schema/Permanent";
import { PlayerState } from "@aegis/shared/schema/PlayerState";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fieldMoveButtonsPreference } from "@/game/fieldOrder/fieldMoveButtonsPreference";
import { fieldOrderStore } from "@/game/fieldOrder/fieldOrderStore";
import { getDroppedFieldOrder } from "@/game/fieldOrder/getDroppedFieldOrder";
import { GameScreen } from "@/game/GameScreen";
import { I18nProvider } from "@/i18n/I18nProvider";
import type { AegisRoom } from "@/net/client";

vi.mock("@/game/screen/hooks/useNothingToDoPrompts", () => ({ useNothingToDoPrompts: () => undefined }));

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("aegis.locale", "en");
  fieldOrderStore.setIds({ matchId: "", ids: [] });
  fieldMoveButtonsPreference.setShown(false);
});
afterEach(cleanup);

function setRect(element: Element, rect: DOMRect) {
  element.getBoundingClientRect = () => rect;
}

function mountField({
  attackerId,
  isDecisionPending = false,
}: { attackerId?: string; isDecisionPending?: boolean } = {}) {
  const state = new GameState();
  state.phase = Phase.Main;
  state.turnSeat = 1;
  state.matchLogId = "match";
  for (const seat of [0, 1] as const) {
    state.players.push(Object.assign(new PlayerState(), { seat, sessionId: `field-${seat}` }));
  }
  for (const permanentId of ["a", "b", "c"]) {
    const topCard = Object.assign(new CardInstance(), {
      cardId: "BT1-009",
      instanceId: `${permanentId}-card`,
      faceUp: true,
    });
    state.players[0]!.battleArea.push(
      Object.assign(new Permanent(), { permanentId, topCard, canAttackPlayer: permanentId === attackerId }),
    );
  }
  if (isDecisionPending) {
    state.pendingDecision = new PendingDecision();
  }
  const send = vi.fn<(type: string, payload: unknown) => void>();
  const room = {
    state,
    connection: { isOpen: true },
    send: (type: string, payload: unknown) => (type === ANIMATION_SPEED_CHANNEL ? undefined : send(type, payload)),
    onMessage: () => () => {},
  } as unknown as AegisRoom;
  const view = () => (
    <I18nProvider>
      <GameScreen
        joinOptions={{ displayName: "Player", deck: { mainDeck: [], eggDeck: [] } }}
        identityColor="Blue"
        onExit={() => undefined}
        demoConnection={{
          room,
          status: "connected",
          error: undefined,
          decision: undefined,
          state,
          events: [],
          acknowledgeDecision: () => undefined,
          sessionId: "field-0",
          roomCode: "",
        }}
      />
    </I18nProvider>
  );
  const { rerender } = render(view());
  if (attackerId) {
    state.turnSeat = 0;
    rerender(view());
  }
  const row = document.querySelector('[data-drop="battle-you"]')!;
  setRect(row, new DOMRect(0, 300, 300, 200));
  const cards = [...row.querySelectorAll<HTMLElement>("[data-field-digimon]")];
  cards.forEach((card, index) => setRect(card, new DOMRect(index * 100, 320, 80, 120)));
  const getIds = () => [...row.querySelectorAll<HTMLElement>("[data-field-digimon]")].map((card) => card.dataset.id);
  return { cards, getIds, send };
}

function pointer({
  target = window,
  type,
  x,
  y,
  pointerType = "mouse",
}: {
  target?: EventTarget;
  type: string;
  x: number;
  y: number;
  pointerType?: string;
}) {
  act(() => {
    target.dispatchEvent(
      new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType }),
    );
  });
}

it.each([
  { permanentId: "a", beforeDigimonId: null, expected: ["b", "c", "a"] },
  { permanentId: "a", beforeDigimonId: "c", expected: ["b", "a", "c"] },
  { permanentId: "c", beforeDigimonId: "a", expected: ["c", "a", "b"] },
  { permanentId: "a", beforeDigimonId: "a", expected: undefined },
  { permanentId: "a", beforeDigimonId: "b", expected: undefined },
  { permanentId: "c", beforeDigimonId: null, expected: undefined },
  { permanentId: "gone", beforeDigimonId: "a", expected: undefined },
  { permanentId: "a", beforeDigimonId: "gone", expected: undefined },
])("drops $permanentId before $beforeDigimonId", ({ permanentId, beforeDigimonId, expected }) => {
  expect(getDroppedFieldOrder({ digimonIds: ["a", "b", "c"], permanentId, beforeDigimonId })).toEqual(expected);
});

it.each([
  { pointerType: "mouse", attackerId: undefined },
  { pointerType: "touch", attackerId: undefined },
  { pointerType: "mouse", attackerId: "a" },
])("reorders by dragging inside the row ($pointerType, attacker $attackerId)", ({ pointerType, attackerId }) => {
  const { cards, getIds, send } = mountField({ attackerId });
  pointer({ target: cards[0]!, type: "pointerdown", x: 40, y: 380, pointerType });
  pointer({ type: "pointermove", x: 40, y: 350, pointerType });
  pointer({ type: "pointermove", x: 210, y: 380, pointerType });
  expect(cards[2]!.querySelector(".game-hand-reorder-marker")?.getAttribute("data-edge")).toBe("before");
  expect(screen.getByText("MOVE HERE")).toBeTruthy();
  pointer({ type: "pointermove", x: 290, y: 380, pointerType });
  expect(cards[2]!.querySelector(".game-hand-reorder-marker")?.getAttribute("data-edge")).toBe("after");
  pointer({ type: "pointerup", x: 290, y: 380, pointerType });
  expect(getIds()).toEqual(["b", "c", "a"]);
  expect(document.querySelector(".game-hand-reorder-marker")).toBeNull();
  expect(send).not.toHaveBeenCalled();
});

it("keeps the other seat's order when a Digimon is dropped", () => {
  fieldOrderStore.setIds({ matchId: "match", ids: ["y", "x"] });
  const { cards } = mountField();
  pointer({ target: cards[0]!, type: "pointerdown", x: 40, y: 380 });
  pointer({ type: "pointermove", x: 290, y: 380 });
  pointer({ type: "pointerup", x: 290, y: 380 });
  expect(fieldOrderStore.getIds("match")).toEqual(["b", "c", "a", "y", "x"]);
});

it("still attacks when the drag ends on the opponent's security", () => {
  const { cards, getIds, send } = mountField({ attackerId: "a" });
  pointer({ target: cards[0]!, type: "pointerdown", x: 40, y: 380 });
  pointer({ type: "pointermove", x: 210, y: 380 });
  setRect(document.querySelector('[data-drop="opp-security"]')!, new DOMRect(0, 0, 100, 100));
  pointer({ type: "pointermove", x: 50, y: 50 });
  pointer({ type: "pointerup", x: 50, y: 50 });
  expect(getIds()).toEqual(["a", "b", "c"]);
  expect(send).toHaveBeenCalledWith("attack", expect.objectContaining({ attackerPermanentId: "a" }));
});

it("keeps the order while a decision is pending", () => {
  const { cards, getIds } = mountField({ isDecisionPending: true });
  pointer({ target: cards[0]!, type: "pointerdown", x: 40, y: 380 });
  pointer({ type: "pointermove", x: 290, y: 380 });
  pointer({ type: "pointerup", x: 290, y: 380 });
  expect(getIds()).toEqual(["a", "b", "c"]);
});

it("opens the card's sheet with move buttons only when the player turns them on", () => {
  const { cards } = mountField();
  pointer({ target: cards[0]!, type: "pointerdown", x: 40, y: 380 });
  pointer({ type: "pointerup", x: 40, y: 380 });
  expect(document.querySelector(".arena-permanent-inspector")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Move right" })).toBeNull();
  expect(screen.queryByText("Drag a Digimon along the row to reorder it", { selector: "p" })).toBeNull();

  act(() => fieldMoveButtonsPreference.setShown(true));
  expect(screen.getByRole("button", { name: "Move right" })).toBeTruthy();
});
