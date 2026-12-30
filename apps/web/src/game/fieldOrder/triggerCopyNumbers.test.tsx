// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import type { DecisionRequest } from "@aegis/shared/protocol/events";
import { buildTriggerKey } from "@aegis/shared/protocol/triggerKey";
import { CardInstance } from "@aegis/shared/schema/CardInstance";
import { Permanent } from "@aegis/shared/schema/Permanent";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createArenaDemoState } from "@/dev/ArenaDemo";
import { fieldOrderStore } from "@/game/fieldOrder/fieldOrderStore";
import { GameScreen } from "@/game/GameScreen";
import { I18nProvider } from "@/i18n";

vi.mock("@/game/screen/hooks/useNothingToDoPrompts", () => ({ useNothingToDoPrompts: () => undefined }));

const CARD_ID = "BT1-010";

beforeEach(() => {
  localStorage.setItem("aegis.locale", "en");
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.useRealTimers();
});

function buildCopy(name: string): Permanent {
  const permanent = new Permanent();
  permanent.permanentId = `perm-${name}`;
  permanent.topCard = new CardInstance();
  permanent.topCard.instanceId = name;
  permanent.topCard.cardId = CARD_ID;
  return permanent;
}

it("numbers the copies in a trigger prompt from left to right after the player rearranged them", async () => {
  const state = createArenaDemoState();
  const { battleArea } = state.players[0]!;
  battleArea.splice(0, battleArea.length, buildCopy("first"), buildCopy("second"));
  fieldOrderStore.setIds({ matchId: state.matchLogId, ids: ["perm-second", "perm-first"] });
  const decision: DecisionRequest = {
    decisionId: "order",
    seat: 0,
    kind: "orderTriggers",
    promptText: "Choose the order.",
    options: {
      triggerKeys: ["first", "second"].map((instanceId) => buildTriggerKey(instanceId, `${CARD_ID}/0`)),
      triggerCardIds: [CARD_ID, CARD_ID],
      triggerIsInherited: [false, false],
    },
  };
  render(
    <I18nProvider>
      <GameScreen
        joinOptions={{ displayName: "Tai", deck: { mainDeck: [], eggDeck: [] } }}
        identityColor="Red"
        onExit={() => {}}
        demoConnection={{
          room: undefined,
          status: "connected",
          state,
          events: [],
          decision,
          acknowledgeDecision: () => {},
          error: undefined,
          sessionId: state.players[0]!.sessionId,
          roomCode: "",
        }}
      />
    </I18nProvider>,
  );
  await act(async () => vi.advanceTimersByTimeAsync(0));

  const copies = [...document.querySelectorAll<HTMLElement>(".game-battle-row--you [data-permanent-id]")];
  expect(copies.map((copy) => copy.dataset.permanentId)).toEqual(["perm-second", "perm-first"]);
  expect(copies.map((copy) => /#\d+/.exec(copy.textContent ?? "")?.[0])).toEqual(["#1", "#2"]);
  expect(screen.getAllByText(/^Field #\d$/).map((label) => label.textContent)).toEqual(["Field #2", "Field #1"]);
});
