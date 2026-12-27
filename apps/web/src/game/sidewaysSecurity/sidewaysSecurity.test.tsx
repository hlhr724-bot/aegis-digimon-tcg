// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it } from "vitest";
import { createArenaDemoState } from "@/dev/ArenaDemo";
import { GameScreen } from "@/game/GameScreen";
import { ArenaBoardSettings } from "@/game/screen/layout/ArenaBoardSettings";
import { sidewaysSecurityPreference } from "@/game/sidewaysSecurity/sidewaysSecurityPreference";
import { I18nProvider } from "@/i18n/I18nProvider";

beforeEach(() => {
  localStorage.clear();
  sidewaysSecurityPreference.setEnabled(false);
});

afterEach(cleanup);

it("turns the security stack sideways on the 2D board when the player asks for it", () => {
  const state = createArenaDemoState();
  const { container } = render(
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
          decision: undefined,
          acknowledgeDecision: () => undefined,
          error: undefined,
          sessionId: state.players[0]!.sessionId,
          roomCode: "",
        }}
      />
      <ArenaBoardSettings />
    </I18nProvider>,
  );
  const board = container.querySelector(".game-board")!;
  expect(board.hasAttribute("data-sideways-security")).toBe(false);

  fireEvent.click(screen.getByRole("switch", { name: /^Sideways security/ }));

  expect(board.hasAttribute("data-sideways-security")).toBe(true);
  expect(localStorage.getItem("aegis.field.sideways-security")).toBe("true");
});
