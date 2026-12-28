// @vitest-environment jsdom
import { CardInstance } from "@aegis/shared/schema/CardInstance";
import { CombatWindow, GameState } from "@aegis/shared/schema/GameState";
import { Permanent } from "@aegis/shared/schema/Permanent";
import { PlayerState } from "@aegis/shared/schema/PlayerState";
import { Phase } from "@aegis/shared/schema/enums";
import type { DecisionRequest } from "@aegis/shared";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/I18nProvider";
import { GameScreen } from "@/game/GameScreen";

vi.mock("@/game/screen/hooks/useNothingToDoPrompts", () => ({ useNothingToDoPrompts: () => undefined }));

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const TARGET_DECISION: DecisionRequest = {
  decisionId: "choose-target",
  seat: 0,
  kind: "chooseTargets",
  stateVersion: 1,
  promptText: "Choose a Digimon",
  sourceCardId: "EX13-060",
  options: { candidateInstanceIds: ["lanamon"], visibleInstanceIds: ["lanamon"], min: 1, max: 1 },
};

function buildState(): GameState {
  const state = new GameState();
  state.phase = Phase.Main;
  state.turnSeat = 1;
  state.stateVersion = 1;
  for (const [seat, permanentId, cardId] of [
    [0, "alphamon", "EX13-060"],
    [1, "lanamon", "BT12-024"],
  ] as const) {
    const player = new PlayerState();
    player.seat = seat;
    player.sessionId = `session-${seat}`;
    const permanent = new Permanent();
    permanent.permanentId = permanentId;
    permanent.controllerSeat = seat;
    permanent.topCard = Object.assign(new CardInstance(), { instanceId: `${permanentId}-top`, cardId, faceUp: true });
    player.battleArea.push(permanent);
    state.players.push(player);
  }
  return state;
}

function buildScreen(state: GameState, decision?: DecisionRequest) {
  return (
    <I18nProvider>
      <GameScreen
        joinOptions={{ displayName: "You", deck: { mainDeck: [], eggDeck: [] } }}
        identityColor="Black"
        onExit={() => undefined}
        demoConnection={{
          room: undefined,
          status: "connected",
          state,
          events: [],
          batches: [],
          decision,
          acknowledgeDecision: () => undefined,
          error: undefined,
          sessionId: "session-0",
          roomCode: "",
        }}
      />
    </I18nProvider>
  );
}

async function inspect(name: string) {
  fireEvent.click(await screen.findByRole("button", { name: `Read ${name}` }));
  return within(await screen.findByRole("dialog", { name }));
}

it("picks and unpicks a legal effect target from its details", async () => {
  render(buildScreen(buildState(), TARGET_DECISION));

  fireEvent.click((await inspect("Lanamon")).getByRole("button", { name: "Select this card" }));
  expect(screen.queryByRole("dialog", { name: "Lanamon" })).toBeNull();
  expect((await inspect("Lanamon")).getByRole("button", { name: "Deselect this card" })).toBeTruthy();
});

it("offers no pick on a card the open decision cannot take", async () => {
  render(buildScreen(buildState(), TARGET_DECISION));

  expect((await inspect("Alphamon")).queryByRole("button", { name: "Select this card" })).toBeNull();
});

it("removes the pick when the decision closes while the details stay open", async () => {
  const state = buildState();
  const { rerender } = render(buildScreen(state, TARGET_DECISION));
  const details = await inspect("Lanamon");
  expect(details.getByRole("button", { name: "Select this card" })).toBeTruthy();

  rerender(buildScreen(state));

  await waitFor(() => expect(details.queryByRole("button", { name: "Select this card" })).toBeNull());
  expect(screen.getByRole("dialog", { name: "Lanamon" })).toBeTruthy();
});

it("opens the block confirmation from an eligible blocker's details", async () => {
  const state = buildState();
  state.combatWindow = Object.assign(new CombatWindow(), {
    kind: "block",
    seat: 0,
    attackerPermanentId: "lanamon",
    eligiblePermanentIds: ["alphamon"],
  });
  render(buildScreen(state));

  fireEvent.click((await inspect("Alphamon")).getByRole("button", { name: "Select this card" }));

  expect(await screen.findByRole("button", { name: "Block" })).toBeTruthy();
});
