// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ServerEvent } from "@aegis/shared/protocol/events";
import type { GameState } from "@aegis/shared/schema/GameState";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createArenaDemoState } from "@/dev/ArenaDemo";
import { GameScreen } from "@/game/GameScreen";
import { MatchLogDisplay } from "@/game/log/MatchLogDisplay";
import { matchLogDisplayPreference } from "@/game/log/matchLogDisplayPreference";
import { I18nProvider } from "@/i18n";
import { singleServerBatch, type ServerBatch } from "@/net/serverBatches";

beforeEach(() => {
  vi.stubGlobal("CSS", { escape: (value: string) => value, supports: () => false });
  localStorage.setItem("aegis.locale", "en");
  matchLogDisplayPreference.set(MatchLogDisplay.POPUPS.value);
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  matchLogDisplayPreference.set(MatchLogDisplay.HIDDEN.value);
  localStorage.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const advance = (milliseconds: number) => act(async () => vi.advanceTimersByTimeAsync(milliseconds));

function createNamedState(): GameState {
  const state = createArenaDemoState();
  state.players[0]!.displayName = "Tai";
  state.players[1]!.displayName = "Matt";
  state.matchTimer = true;
  return state;
}

async function watchMatch(state: GameState) {
  const view = (batches: readonly ServerBatch[]) => (
    <I18nProvider>
      <GameScreen
        startMode="spectator"
        joinOptions={{ displayName: "Kari", deck: { mainDeck: [], eggDeck: [] } }}
        identityColor="Red"
        onExit={() => {}}
        demoConnection={{
          room: undefined,
          status: "connected",
          state,
          batches,
          events: batches.flatMap((batch) => batch.events),
          decision: undefined,
          acknowledgeDecision: () => {},
          error: undefined,
          sessionId: undefined,
          roomCode: "",
        }}
      />
    </I18nProvider>
  );
  const rendered = render(view([]));
  await advance(0);
  return { show: (events: ServerEvent[]) => rendered.rerender(view([singleServerBatch(events, 1)])) };
}

function findSecondPersonTexts(): string[] {
  return [...document.querySelectorAll<HTMLElement>("body *")]
    .filter((element) => !element.closest("script, style"))
    .flatMap((element) => [
      ...[...element.childNodes]
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent ?? ""),
      element.getAttribute("aria-label") ?? "",
      element.getAttribute("title") ?? "",
    ])
    .filter((text) => /\b(your|yours|you|opponent)\b/i.test(text.replace(/#\S+/g, "")));
}

it("names both players on the board that a spectator watches", async () => {
  await watchMatch(createNamedState());
  expect(screen.getAllByRole("group", { name: "Tai's battle area" })).toHaveLength(1);
  expect(screen.getAllByRole("group", { name: "Matt's battle area" })).toHaveLength(1);
  expect(document.querySelector(".game-log-ticker__status")?.textContent).toContain("Tai's turn");
  expect(findSecondPersonTexts()).toEqual([]);
});

it("names the player behind each arrival and notice that a spectator reads", async () => {
  const state = createNamedState();
  const { show } = await watchMatch(state);
  const played = state.players[0]!.battleArea.find((permanent) => permanent.topCard.cardId === "BT26-009")!;
  show([
    {
      kind: "cardPlayed",
      seat: 0,
      cardId: played.topCard.cardId,
      artId: played.topCard.artId,
      permanentId: played.permanentId,
    },
    {
      kind: "cardsMoved",
      from: "hand",
      to: "trash",
      seat: 0,
      instanceIds: ["discarded"],
      cardIds: ["BT1-010"],
    },
    {
      kind: "effectTriggered",
      seat: 0,
      sourceCardId: "BT1-010",
      sourceInstanceId: "discarded",
      effectKey: "BT1-010/ir-0-0",
      description: "[On Deletion] Gain 1 memory.",
      timing: "OnDeletion",
    },
    { kind: "securityRecovered", seat: 0, amount: 1 },
  ]);
  const seen = new Set<string>();
  for (let step = 0; step < 120; step += 1) {
    await advance(100);
    document
      .querySelectorAll(
        ".battle-showcase__caption, .card-move-strip__owner, .match-notice__owner, .match-notice__label",
      )
      .forEach((element) => seen.add(`${element.className}: ${element.textContent}`));
  }
  expect([...seen].sort()).toEqual([
    "battle-showcase__caption: Tai played Hyokomon",
    "card-move-strip__owner: Tai",
    "match-notice__label: On Deletion",
    "match-notice__label: Tai's security",
    "match-notice__owner: Tai",
  ]);
  expect(findSecondPersonTexts()).toEqual([]);
});

it("titles an opened pile with its player's name for a spectator", async () => {
  await watchMatch(createNamedState());
  fireEvent.click(screen.getAllByRole("button", { name: /trash/i })[0]!);
  expect(screen.getByRole("dialog", { name: "Matt's trash" })).toBeTruthy();
  expect(findSecondPersonTexts()).toEqual([]);
});
