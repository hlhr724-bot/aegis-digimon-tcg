// @vitest-environment jsdom
import {
  ANIMATION_SPEED_CHANNEL,
  CardInstance,
  GameState,
  Permanent,
  Phase,
  PlayerState,
  type DecisionRequest,
} from "@aegis/shared";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { compactHandPreference } from "@/game/compactHand/compactHandPreference";
import { PORTRAIT_ARENA_QUERY } from "@/game/screen/queries";
import { I18nProvider } from "../i18n";
import type { AegisRoom } from "../net/client";
import { GameScreen } from "./GameScreen";

vi.mock("@/game/screen/hooks/useNothingToDoPrompts", () => ({ useNothingToDoPrompts: () => undefined }));

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("aegis.locale", "en");
  vi.stubGlobal("matchMedia", (query: string) => ({
    media: query,
    matches: query === PORTRAIT_ARENA_QUERY,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
});
afterEach(() => {
  cleanup();
  compactHandPreference.setEnabled(true);
  vi.unstubAllGlobals();
});

function mountHand() {
  const state = new GameState();
  state.phase = Phase.Main;
  for (const seat of [0, 1] as const) {
    const player = new PlayerState();
    player.seat = seat;
    player.sessionId = `session-${seat}`;
    state.players.push(player);
  }
  for (const instanceId of ["a", "b"]) {
    const card = new CardInstance();
    card.instanceId = instanceId;
    card.cardId = "BT1-009";
    state.players[0]!.hand.push(card);
  }
  const send = vi.fn<(type: string, payload: unknown) => void>();
  const room = {
    state,
    connection: { isOpen: true },
    send: (type: string, payload: unknown) => (type === ANIMATION_SPEED_CHANNEL ? undefined : send(type, payload)),
    onMessage: () => () => {},
  } as unknown as AegisRoom;
  const view = (decision?: DecisionRequest) => (
    <I18nProvider>
      <GameScreen
        joinOptions={{ displayName: "Player", deck: { mainDeck: [], eggDeck: [] } }}
        identityColor="Blue"
        onExit={() => undefined}
        demoConnection={{
          room,
          status: "connected",
          error: undefined,
          decision,
          state,
          events: [],
          acknowledgeDecision: () => undefined,
          sessionId: "session-0",
          roomCode: "",
        }}
      />
    </I18nProvider>
  );
  const mounted = render(view());
  return { state, send, refresh: (decision?: DecisionRequest) => mounted.rerender(view(decision)) };
}

const isHandEnlarged = () => document.querySelector(".game-board")!.hasAttribute("data-hand-enlarged");
const card = () => screen.getByTestId("hand").querySelector<HTMLElement>('[data-hand-instance-id="a"]')!;
function tap() {
  for (const [target, type] of [
    [card(), "pointerdown"],
    [window, "pointerup"],
  ] as const)
    act(() => {
      target.dispatchEvent(
        new PointerEvent(type, { bubbles: true, clientX: 20, clientY: 680, pointerId: 1, pointerType: "touch" }),
      );
    });
}

it("enlarges the compact hand on the first tap and opens the card on the next", () => {
  mountHand();
  expect(screen.getByRole("button", { name: "Enlarge hand" }).getAttribute("aria-expanded")).toBe("false");
  tap();
  expect(screen.getByRole("button", { name: "Shrink hand" }).getAttribute("aria-expanded")).toBe("true");
  expect(screen.queryByRole("dialog")).toBeNull();
  tap();
  expect(screen.getByRole("dialog")).toBeTruthy();
});

it("opens a card from the keyboard without enlarging the hand first", () => {
  mountHand();
  fireEvent.keyDown(card(), { key: "Enter" });
  expect(screen.getByRole("dialog")).toBeTruthy();
});

it("shrinks the hand again once a card leaves it, and keeps it enlarged through a draw", () => {
  const { state, refresh } = mountHand();
  fireEvent.click(screen.getByRole("button", { name: "Enlarge hand" }));
  const drawn = new CardInstance();
  drawn.instanceId = "c";
  drawn.cardId = "BT1-009";
  state.players[0]!.hand.push(drawn);
  refresh();
  expect(screen.getByRole("button", { name: "Shrink hand" })).toBeTruthy();
  state.players[0]!.hand.pop();
  refresh();
  expect(screen.getByRole("button", { name: "Enlarge hand" })).toBeTruthy();
});

it("shrinks the hand on a press outside it, but not while its card is open", () => {
  mountHand();
  tap();
  tap();
  fireEvent.pointerDown(screen.getByRole("dialog"));
  expect(screen.getByRole("button", { name: "Shrink hand" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  fireEvent.pointerDown(document.body);
  expect(screen.getByRole("button", { name: "Enlarge hand" })).toBeTruthy();
});

it("opens the trash that the enlarged hand covers and keeps the hand enlarged behind it", () => {
  const { state, refresh } = mountHand();
  const discarded = new CardInstance();
  discarded.instanceId = "discarded";
  discarded.cardId = "BT1-010";
  state.players[0]!.trash.push(discarded);
  refresh();
  const trashButton = () => document.querySelector<HTMLButtonElement>(".game-hand-trash");
  expect(trashButton()).toBeNull();
  tap();
  expect(trashButton()?.getAttribute("aria-label")).toBe("Trash: 1 discarded cards");
  fireEvent.pointerDown(trashButton()!);
  fireEvent.click(trashButton()!);
  fireEvent.pointerDown(screen.getByRole("dialog"));
  expect(isHandEnlarged()).toBe(true);
});

it("offers the covered trash while a hand pick enlarges the hand", () => {
  const { state, refresh } = mountHand();
  const discarded = new CardInstance();
  discarded.instanceId = "discarded";
  discarded.cardId = "BT1-010";
  state.players[0]!.trash.push(discarded);
  refresh({
    decisionId: "hand-pick",
    seat: 0,
    kind: "selectCards",
    promptText: "Select a card from your hand.",
    options: { candidateInstanceIds: ["a", "b"], min: 1, max: 1 },
  });
  expect(isHandEnlarged()).toBe(true);
  expect(screen.queryByRole("button", { name: "Shrink hand" })).toBeNull();
  fireEvent.click(document.querySelector(".game-hand-trash")!);
  expect(screen.getByRole("dialog", { name: "Your trash" })).toBeTruthy();
});

it("steps the hand aside while its card needs a base and brings it back on a tap", () => {
  const { state, refresh } = mountHand();
  const base = new CardInstance();
  base.instanceId = "base";
  base.cardId = "BT1-010";
  const raising = new Permanent();
  raising.permanentId = "raising";
  raising.topCard = base;
  state.players[0]!.breeding = raising;
  state.players[0]!.hand[0]!.digivolveTargetPermanentIds.push("raising");
  refresh();
  tap();
  tap();
  const digivolve = screen.getByRole("button", { name: "Digivolve" });
  fireEvent.pointerDown(digivolve);
  fireEvent.click(digivolve);
  expect(screen.getByRole("button", { name: "Enlarge hand" })).toBeTruthy();
  tap();
  expect(screen.getByRole("button", { name: "Shrink hand" })).toBeTruthy();
});

it("teaches the tap until the player enlarges the hand once", () => {
  const hint = () => screen.queryByRole("button", { name: "Tap to enlarge" });
  mountHand();
  expect(hint()).toBeTruthy();
  tap();
  expect(hint()).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Shrink hand" }));
  expect(hint()).toBeNull();
  cleanup();
  mountHand();
  expect(hint()).toBeNull();
});

it("swaps to the large hand as soon as the player turns the compact one off", () => {
  mountHand();
  const compactWidth = parseFloat(card().querySelector<HTMLElement>("div")!.style.width);
  act(() => compactHandPreference.setEnabled(false));
  expect(screen.queryByRole("button", { name: "Enlarge hand" })).toBeNull();
  expect(parseFloat(card().querySelector<HTMLElement>("div")!.style.width)).toBeGreaterThan(compactWidth);
  expect(localStorage.getItem("aegis.hand.compact")).toBe("false");
  tap();
  expect(screen.getByRole("dialog")).toBeTruthy();
});

it("folds a hand opened before a hand pick while the player views the board", () => {
  const { refresh } = mountHand();
  fireEvent.click(screen.getByRole("button", { name: "Enlarge hand" }));
  refresh({
    decisionId: "hand-pick",
    seat: 0,
    kind: "selectCards",
    promptText: "Select a card from your hand.",
    options: { candidateInstanceIds: ["a", "b"], min: 1, max: 1 },
  });
  expect(isHandEnlarged()).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "View board" }));
  expect(isHandEnlarged()).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Return to decision" }));
  expect(isHandEnlarged()).toBe(true);
});

it("still opens the hand on a tap while the player views the board from another prompt", () => {
  const { refresh } = mountHand();
  refresh({ decisionId: "optional", seat: 0, kind: "optional", promptText: "Activate this effect?" });
  fireEvent.click(screen.getByRole("button", { name: "View board" }));
  expect(isHandEnlarged()).toBe(false);
  tap();
  expect(isHandEnlarged()).toBe(true);
});
