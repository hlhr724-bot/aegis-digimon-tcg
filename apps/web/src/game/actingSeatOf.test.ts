import { expect, it, vi } from "vitest";
import { actingSeatOf } from "@/game/actingSeatOf";
import { sendIntent, type AegisRoom } from "@/net/client";

type ActingState = Parameters<typeof actingSeatOf>[0];

const turn = { gameOver: false, pendingDecision: undefined, combatWindow: undefined, turnSeat: 1 } as ActingState;

it("follows the seat that must answer before the turn player", () => {
  const window = { ...turn, combatWindow: { seat: 0 } } as ActingState;

  expect(actingSeatOf(turn)).toBe(1);
  expect(actingSeatOf(window)).toBe(0);
  expect(actingSeatOf({ ...window, pendingDecision: { seat: 1 } } as ActingState)).toBe(1);
  expect(actingSeatOf({ ...turn, gameOver: true })).toBe(0);
});

it("names the acting seat in intents only when the session controls both seats", () => {
  const send = vi.fn<(type: string, payload: unknown) => void>();
  const room = (state: object) =>
    ({ state: { ...turn, rollbackRevision: 0, ...state }, connection: { isOpen: true }, send }) as unknown as AegisRoom;

  sendIntent(room({ controlsBothSeats: true }), { type: "endPhase" });
  sendIntent(room({ controlsBothSeats: false }), { type: "endPhase" });

  expect(send.mock.calls.map(([, payload]) => payload)).toEqual([
    { rollbackRevision: 0, actingSeat: 1 },
    { rollbackRevision: 0 },
  ]);
});
