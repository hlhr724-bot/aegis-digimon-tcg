import type { ReplayPosition } from "@aegis/shared/replays/practice/ReplayPosition";
import { useEffect } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { GameState, PlayerState, type MatchReplay } from "@aegis/shared";
import { I18nProvider } from "@/i18n";
import type { ReplayPracticeOpponent } from "@/replays/practice/ReplayPracticeOpponent";
import { ReplayPlayer } from "@/replays/ReplayPlayer";
import { validateReplay } from "@/replays/validation";
import type { PresentationProbe } from "@/game/presentationProbe";
import type { DeckListing } from "@/game/decks";

const playback = vi.hoisted(() => ({
  idle: true,
  probe: undefined as PresentationProbe | undefined,
}));
vi.mock("../game/GameScreen", () => ({
  GameScreen: ({ devProbe, demoConnection }: { devProbe: PresentationProbe; demoConnection: { state: GameState } }) => {
    useEffect(() => {
      playback.idle = !demoConnection.state.gameOver;
      playback.probe = devProbe;
      devProbe.onQueue?.({
        queue: {
          isIdle: () => playback.idle,
          setRate: vi.fn<(rate: number) => void>(),
          resume: vi.fn<() => void>(),
          pause: vi.fn<() => void>(),
        },
      } as unknown as Parameters<NonNullable<PresentationProbe["onQueue"]>>[0]);
    }, [devProbe, demoConnection.state]);
    return <div>Replay board</div>;
  },
}));
vi.mock("./ReplayRecording", () => ({
  ReplayRecording: ({ finished }: { finished: boolean }) => (
    <output data-testid="recording-finished">{String(finished)}</output>
  ),
}));

function buildReplay(): MatchReplay {
  const state = new GameState();
  for (const seat of [0, 1] as const) {
    state.players.push(Object.assign(new PlayerState(), { seat, displayName: `Player ${seat}` }));
  }
  state.stateVersion = 1;
  const first = state.toJSON() as unknown as GameState;
  state.stateVersion = 2;
  state.gameOver = true;
  state.winnerSeat = 0;
  return {
    id: "ending",
    mode: "casual",
    players: ["Player 0", "Player 1"],
    startedAt: 0,
    finishedAt: 10_000,
    winnerSeat: 0,
    frameCount: 2,
    format: "aegis-replay",
    version: 1,
    viewerSeat: 0,
    visibleHandSeats: [0, 1],
    frames: [
      { atMs: 0, state: first, events: [] },
      {
        atMs: 1000,
        state: state.toJSON() as unknown as GameState,
        events: [
          {
            kind: "gameOver",
            result: { outcome: "win", winnerSeat: 0 },
            reason: "surrender",
            seq: 1,
            batch: "end",
            stateVersion: 2,
          },
        ],
      },
    ],
  };
}

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(HTMLElement.prototype, "getAnimations");
  Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("shows the result only after final animations settle and holds it for two real seconds before stopping recording", () => {
  vi.useFakeTimers();
  Object.defineProperty(HTMLElement.prototype, "getAnimations", { configurable: true, value: () => [] });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  render(
    <I18nProvider>
      <ReplayPlayer replay={buildReplay()} onClose={vi.fn<() => void>()} />
    </I18nProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Play" }));
  act(() => vi.advanceTimersByTime(1000));
  expect(screen.queryByText("Victory")).toBeNull();
  expect(screen.getByTestId("recording-finished").textContent).toBe("false");
  act(() => {
    playback.idle = true;
    vi.advanceTimersByTime(50);
  });
  expect(screen.getByText("Victory")).toBeTruthy();
  expect(screen.getByText("Your opponent surrendered.")).toBeTruthy();
  act(() => vi.advanceTimersByTime(1999));
  expect(screen.getByTestId("recording-finished").textContent).toBe("false");
  act(() => vi.advanceTimersByTime(1));
  expect(screen.getByTestId("recording-finished").textContent).toBe("true");
  fireEvent.click(screen.getByRole("button", { name: "Go to start" }));
  expect(screen.getByTestId("recording-finished").textContent).toBe("false");
  expect(screen.queryByText("Victory")).toBeNull();
});

it("accepts legacy replays and bounded optional deck snapshots but rejects malformed metadata", () => {
  const legacy = buildReplay();
  expect(validateReplay(legacy)).toBe(true);
  const replay = {
    ...legacy,
    decks: [{ deckName: "Starter", mainDeck: ["BT1-010"], eggDeck: [] }, null],
    deckIcons: ["BT1-010", null],
  };
  expect(validateReplay(replay)).toBe(true);
  expect(validateReplay({ ...replay, decks: [replay.decks[0]] })).toBe(false);
  expect(validateReplay({ ...replay, deckIcons: ["BT1-010", "PRIVATE"] })).toBe(false);
  expect(
    validateReplay({ ...replay, decks: [{ ...replay.decks[0], mainDeck: Array(101).fill("BT1-010") }, null] }),
  ).toBe(false);
});

it("accepts recorded hidden cards but rejects orders that point outside the card list", () => {
  const replay = buildReplay();
  const cards = [{ instanceId: "a", cardId: "BT1-010", artId: "" }];
  const withHidden = (changes: unknown, listed: unknown = cards) => ({
    ...replay,
    hiddenCards: [
      { cards: listed, changes },
      { cards: [], changes: [] },
    ],
  });
  expect(validateReplay(withHidden([{ frame: 0, deck: [0], eggDeck: [], security: [] }]))).toBe(true);
  expect(validateReplay(withHidden([{ frame: 0, deck: [1] }]))).toBe(false);
  expect(validateReplay(withHidden([{ frame: 0, security: ["0"] }]))).toBe(false);
  expect(validateReplay(withHidden([{ deck: [0] }]))).toBe(false);
  expect(validateReplay(withHidden([], [{ instanceId: "a", cardId: 1, artId: "" }]))).toBe(false);
  expect(validateReplay({ ...replay, hiddenCards: [{ cards, changes: [] }] })).toBe(false);
});

it("waits for final animations when stepping to the last action while paused", () => {
  vi.useFakeTimers();
  Object.defineProperty(HTMLElement.prototype, "getAnimations", { configurable: true, value: () => [] });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  render(
    <I18nProvider>
      <ReplayPlayer replay={buildReplay()} onClose={vi.fn<() => void>()} />
    </I18nProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Next action" }));
  expect(screen.queryByText("Victory")).toBeNull();
  act(() => {
    playback.idle = true;
    vi.advanceTimersByTime(50);
  });
  expect(screen.getByText("Victory")).toBeTruthy();
  expect(screen.getByTestId("recording-finished").textContent).toBe("false");
});

it.each([
  { viewerSeat: 0 as const, visibleHandSeats: [0, 1] as const, offered: true },
  { viewerSeat: -1 as const, visibleHandSeats: [1] as const, offered: true },
  { viewerSeat: -1 as const, visibleHandSeats: [] as const, offered: false },
])(
  "offers the recorded hand setting only when the replay holds a hand (viewer $viewerSeat, hands $visibleHandSeats)",
  ({ viewerSeat, visibleHandSeats, offered }) => {
    Object.defineProperty(HTMLElement.prototype, "getAnimations", { configurable: true, value: () => [] });
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
      },
    );
    render(
      <I18nProvider>
        <ReplayPlayer
          replay={{ ...buildReplay(), viewerSeat, visibleHandSeats: [...visibleHandSeats] }}
          onClose={vi.fn<() => void>()}
        />
      </I18nProvider>,
    );
    expect(screen.queryByRole("combobox", { name: "Recorded hand" }) !== null).toBe(offered);
    expect(screen.getByRole("combobox", { name: "Turn" })).toBeTruthy();
  },
);

function renderPlayer(
  replay: MatchReplay,
  onCopyDeck?: (deck: DeckListing) => void,
  onPlayFromHere?: (position: ReplayPosition, opponent: ReplayPracticeOpponent) => void,
) {
  Object.defineProperty(HTMLElement.prototype, "getAnimations", { configurable: true, value: () => [] });
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", { configurable: true, value: () => undefined });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  render(
    <I18nProvider>
      <ReplayPlayer
        replay={replay}
        onClose={vi.fn<() => void>()}
        onCopyDeck={onCopyDeck}
        onPlayFromHere={onPlayFromHere}
      />
    </I18nProvider>,
  );
}

it("keeps the controls hidden after the viewer hides them until the viewer shows them again", () => {
  vi.useFakeTimers();
  renderPlayer(buildReplay());
  fireEvent.click(screen.getByRole("button", { name: "Hide controls" }));
  expect(screen.queryByRole("button", { name: "Play" })).toBeNull();
  act(() => {
    fireEvent.pointerMove(screen.getByRole("region", { name: "Replays" }));
    vi.advanceTimersByTime(5000);
  });
  expect(screen.queryByRole("button", { name: "Play" })).toBeNull();
  const show = screen.getByRole("button", { name: "Show controls" });
  expect(show.getAttribute("aria-expanded")).toBe("false");
  fireEvent.click(show);
  expect(screen.getByRole("button", { name: "Play" })).toBeTruthy();
});

it("lets the cards finish arriving while the replay is paused after a jump", () => {
  vi.useFakeTimers();
  renderPlayer(buildReplay());
  const entrance = {
    playState: "running",
    playbackRate: 1,
    updatePlaybackRate: vi.fn<(rate: number) => void>(),
    pause: vi.fn<() => void>(),
    play: vi.fn<() => void>(),
  };
  Object.defineProperty(HTMLElement.prototype, "getAnimations", { configurable: true, value: () => [entrance] });
  vi.stubGlobal("CSSAnimation", class {});
  fireEvent.change(screen.getByRole("slider", { name: "Replay position" }), { target: { value: "1" } });
  act(() => {
    vi.advanceTimersByTime(200);
  });
  expect(screen.getByRole("button", { name: "Play" })).toBeTruthy();
  expect(entrance.pause).not.toHaveBeenCalled();
});

it("toggles skip thinking time as a labelled switch", () => {
  renderPlayer(buildReplay());
  const skipThinking = screen.getByRole("switch", { name: "Skip thinking time" });
  expect(skipThinking.getAttribute("aria-checked")).toBe("true");
  fireEvent.click(skipThinking);
  expect(skipThinking.getAttribute("aria-checked")).toBe("false");
});

it("names each deck button with its player and deck", () => {
  renderPlayer({ ...buildReplay(), decks: [{ deckName: "Starter", mainDeck: ["BT1-010"], eggDeck: [] }, null] });
  const deck = screen.getByRole("button", { name: /Starter/ });
  expect(deck.getAttribute("title")).toMatch(/ · Starter$/);
});

it("copies a recorded player deck from the replay deck window", () => {
  const onCopyDeck = vi.fn<(deck: DeckListing) => void>();
  renderPlayer(
    { ...buildReplay(), decks: [{ deckName: "Starter", mainDeck: ["BT1-010", "BT1-010"], eggDeck: [] }, null] },
    onCopyDeck,
  );
  fireEvent.click(screen.getByRole("button", { name: /Starter/ }));
  fireEvent.click(screen.getByRole("button", { name: "Copy to edit" }));
  expect(onCopyDeck).toHaveBeenCalledWith(
    expect.objectContaining({ name: "Starter", mainDeck: ["BT1-010", "BT1-010"], eggDeck: [] }),
  );
  expect(screen.getByRole("button", { name: "Copied!" }).hasAttribute("disabled")).toBe(true);
});

it("opens a recorded player deck in the same deck window as the match result", () => {
  renderPlayer({ ...buildReplay(), decks: [{ deckName: "Starter", mainDeck: ["BT1-010"], eggDeck: [] }, null] });
  fireEvent.click(screen.getByRole("button", { name: /Starter/ }));
  const dialog = screen.getByRole("dialog", { name: /Starter/ });
  expect(dialog.textContent).toContain("Deck used in this duel");
  expect(dialog.textContent).toContain("1 cards + 0 eggs");
  expect(screen.getByRole("button", { name: "Export PNG" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(screen.queryByRole("dialog", { name: /Starter/ })).toBeNull();
});

it("offers no deck copy when the replay is opened without a deck library", () => {
  renderPlayer({ ...buildReplay(), decks: [{ deckName: "Starter", mainDeck: ["BT1-010"], eggDeck: [] }, null] });
  fireEvent.click(screen.getByRole("button", { name: /Starter/ }));
  expect(screen.queryByRole("button", { name: "Copy to edit" })).toBeNull();
});

it("offers to play from the current position only when both decklists are known", () => {
  const onPlayFromHere = vi.fn<(position: ReplayPosition, opponent: ReplayPracticeOpponent) => void>();
  const deck = { deckName: "Starter", mainDeck: ["BT1-010"], eggDeck: [] };
  renderPlayer({ ...buildReplay(), decks: [deck, null] }, undefined, onPlayFromHere);
  expect(screen.queryByRole("button", { name: "Play from here" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Play both sides" })).toBeNull();
  cleanup();

  renderPlayer({ ...buildReplay(), decks: [deck, deck] }, undefined, onPlayFromHere);
  fireEvent.click(screen.getByRole("button", { name: "Play from here" }));
  expect(onPlayFromHere).toHaveBeenLastCalledWith(expect.objectContaining({ seats: expect.any(Array) }), "bot");
  fireEvent.click(screen.getByRole("button", { name: "Play both sides" }));
  expect(onPlayFromHere).toHaveBeenLastCalledWith(expect.objectContaining({ seats: expect.any(Array) }), "both-seats");
  fireEvent.click(screen.getByRole("button", { name: "Play with a friend" }));
  expect(onPlayFromHere).toHaveBeenLastCalledWith(expect.objectContaining({ seats: expect.any(Array) }), "friend");
});

it("copies the action history as plain text", async () => {
  const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue();
  vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
  renderPlayer(buildReplay());
  fireEvent.click(screen.getByRole("button", { name: "Show action history" }));
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Copy action history" }));
  });
  const text = writeText.mock.calls[0]![0];
  expect(text.split("\n")).toHaveLength(2);
  expect(text.startsWith("1. Turn ")).toBe(true);
  expect(screen.getByText("Copied!")).toBeTruthy();
});

it("shows and copies what each player chose in the action history", async () => {
  const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
  const replay = buildReplay();
  const visibleCards = [
    { instanceId: "siriusmon", cardId: "EX12-018" },
    { instanceId: "metalgarurumon", cardId: "EX12-035" },
  ];
  replay.frames[1]!.decisions = [["siriusmon"], ["siriusmon", "metalgarurumon"]].map((instanceIds) => ({
    request: {
      decisionId: instanceIds.join(),
      seat: 1,
      kind: "chooseTargets",
      promptText: "Delete a Digimon",
      options: {
        visibleCards,
        candidateInstanceIds: visibleCards.map(({ instanceId }) => instanceId),
        effectText: "[On Deletion] Delete a Digimon. Then, trash a security card.",
      },
    },
    response: { kind: "chooseTargets", instanceIds },
  }));
  renderPlayer(replay);

  fireEvent.click(screen.getByRole("button", { name: "Show action history" }));
  expect(screen.getAllByText("Delete a Digimon")).toHaveLength(2);
  expect(screen.getAllByText("Siriusmon")).toHaveLength(2);
  expect(screen.getAllByText("EX12-018")).toHaveLength(2);
  expect(screen.getAllByText("EX12-035")).toHaveLength(2);
  expect(screen.getAllByText("Player 1 chose")).toHaveLength(2);
  expect(screen.getByText("Not chosen").nextElementSibling?.textContent).toBe("MetalGarurumonEX12-035");
  fireEvent.click(screen.getAllByText("Player 1 chose")[0]!);
  expect(screen.getAllByText("[On Deletion] Delete a Digimon. Then, trash a security card.")).toHaveLength(2);
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Copy action history" }));
  });
  expect(writeText.mock.calls[0]![0].split("\n")[1]).toContain(
    "Player 1 · Delete a Digimon → Chose: Siriusmon (EX12-018), MetalGarurumon (EX12-035) · ",
  );
});

it("shows and copies the text of the accepted effect in the action history", async () => {
  const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
  const effect =
    "[All Turns] [Once Per Turn] When your opponent's hand is trashed from, you may delete all of their lowest level Digimon.";
  const replay = buildReplay();
  replay.frames[1]!.decisions = [
    {
      request: {
        decisionId: "order",
        seat: 0,
        kind: "orderTriggers",
        promptText: "Choose the next pending effect to resolve.",
        options: {
          triggerKeys: ["barbamon"],
          triggerCardIds: ["EX14-054"],
          triggerTimings: ["AllTurns"],
          triggerDescriptions: [effect],
        },
      },
      response: { kind: "orderTriggers", order: ["barbamon"], optionalAnswers: { barbamon: true } },
    },
  ];
  renderPlayer(replay);

  fireEvent.click(screen.getByRole("button", { name: "Show action history" }));
  expect(screen.getByText("Barbamon (Yes)").parentElement?.textContent).toContain(effect);
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Copy action history" }));
  });
  expect(writeText.mock.calls[0]![0]).toContain(`Chose: Barbamon (Yes) (EX14-054) — ${effect}`);
});

it("reports a failed action history copy", async () => {
  vi.stubGlobal("navigator", {
    ...navigator,
    clipboard: { writeText: vi.fn<(text: string) => Promise<void>>().mockRejectedValue(new Error("denied")) },
  });
  renderPlayer(buildReplay());
  fireEvent.click(screen.getByRole("button", { name: "Show action history" }));
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Copy action history" }));
  });
  expect(screen.getByText("Copy failed. Try again.")).toBeTruthy();
});

it("accepts spectator replays with or without recorded hands", () => {
  const spectator = { ...buildReplay(), viewerSeat: -1 };
  expect(validateReplay({ ...spectator, visibleHandSeats: [] })).toBe(true);
  expect(validateReplay({ ...spectator, visibleHandSeats: [0, 1] })).toBe(true);
  expect(validateReplay({ ...spectator, visibleHandSeats: [1, 1] })).toBe(false);
});

it("plays and pauses with Space and toggles the controls with V", () => {
  renderPlayer(buildReplay());
  fireEvent.keyDown(document.body, { key: " ", code: "Space" });
  expect(screen.getByRole("button", { name: "Pause" }).getAttribute("aria-pressed")).toBe("true");
  fireEvent.keyDown(document.body, { key: " ", code: "Space" });
  expect(screen.getByRole("button", { name: "Play" }).getAttribute("aria-pressed")).toBe("false");
  fireEvent.keyDown(document.body, { key: "v", code: "KeyV" });
  expect(screen.queryByRole("button", { name: "Play" })).toBeNull();
  fireEvent.keyDown(document.body, { key: "v", code: "KeyV" });
  expect(screen.getByRole("button", { name: "Play" })).toBeTruthy();
});

it("leaves replay shortcuts to text fields and focused buttons", () => {
  renderPlayer(buildReplay());
  const field = document.createElement("input");
  document.body.append(field);
  fireEvent.keyDown(field, { key: "v", code: "KeyV" });
  fireEvent.keyDown(field, { key: " ", code: "Space" });
  expect(screen.getByRole("button", { name: "Play" }).getAttribute("aria-pressed")).toBe("false");
  field.remove();
  fireEvent.keyDown(screen.getByRole("button", { name: "Play" }), { key: " ", code: "Space" });
  expect(screen.getByRole("button", { name: "Play" }).getAttribute("aria-pressed")).toBe("false");
});

it("explains a replay stopped by a rules change instead of announcing a result", () => {
  const replay = { ...buildReplay(), stoppedAtRulesChange: true };
  expect(validateReplay(structuredClone(replay))).toBe(true);
  expect(validateReplay({ ...structuredClone(replay), stoppedAtRulesChange: "yes" })).toBe(false);
  Object.defineProperty(HTMLElement.prototype, "getAnimations", { configurable: true, value: () => [] });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  render(
    <I18nProvider>
      <ReplayPlayer replay={replay} onClose={vi.fn<() => void>()} />
    </I18nProvider>,
  );
  expect(screen.getByRole("note").textContent).toContain("older card rules");
  fireEvent.click(screen.getByRole("button", { name: "Go to end" }));
  expect(screen.queryByText("Victory")).toBeNull();
  expect(screen.queryByText("Your opponent surrendered.")).toBeNull();
  expect(screen.queryByText("Winner: Player 0")).toBeNull();
});

it("offers fullscreen in the playback options only where the browser supports it", () => {
  const requestFullscreen = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
  Object.defineProperty(document, "fullscreenElement", { configurable: true, value: null });
  Object.defineProperty(document, "fullscreenEnabled", { configurable: true, value: false });
  Object.defineProperty(document.documentElement, "requestFullscreen", {
    configurable: true,
    value: requestFullscreen,
  });
  try {
    renderPlayer(buildReplay());
    expect(screen.queryByRole("button", { name: "Full screen" })).toBeNull();
    cleanup();
    Object.defineProperty(document, "fullscreenEnabled", { configurable: true, value: true });
    renderPlayer(buildReplay());
    fireEvent.click(screen.getByRole("button", { name: "Full screen" }));
    expect(requestFullscreen).toHaveBeenCalledOnce();
  } finally {
    Reflect.deleteProperty(document, "fullscreenElement");
    Reflect.deleteProperty(document, "fullscreenEnabled");
    Reflect.deleteProperty(document.documentElement, "requestFullscreen");
  }
});

async function advanceRenderedPlayback() {
  for (let step = 0; step < 200; step++) {
    await act(() => vi.advanceTimersByTimeAsync(50));
  }
}

it.each([
  ["Play", "Action 6 of 6"],
  ["Next action", "Action 5 of 6"],
])("stops playback at the end of an opened segment and continues past it with %s", async (control, position) => {
  vi.useFakeTimers();
  playback.idle = true;
  const segment = {
    id: "n1",
    matchId: "ending",
    frameIndex: 1,
    turn: 0,
    text: "Three attacks",
    title: "Finisher",
    category: "combo",
    endFrameIndex: 3,
    createdAt: 1,
    updatedAt: 1,
  };
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async () =>
      Response.json({ markers: [], notes: [segment], canAnnotate: true, ownReplayIds: [] }),
    ),
  );
  const replay = buildReplay();
  const first = replay.frames[0]!;
  const frames = Array.from({ length: 6 }, (_, index) => ({ ...first, atMs: index * 1000 }));
  renderPlayer({ ...replay, frames, frameCount: frames.length });
  await act(() => vi.advanceTimersByTimeAsync(0));

  fireEvent.click(screen.getByRole("button", { name: /Finisher/ }));
  await act(() => vi.advanceTimersByTimeAsync(1000));
  expect(screen.getByText("Action 2 of 6")).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: "Play" }));
  await advanceRenderedPlayback();
  expect(screen.getByText("Action 4 of 6")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Play" }).getAttribute("aria-pressed")).toBe("false");

  fireEvent.click(screen.getByRole("button", { name: control }));
  await advanceRenderedPlayback();
  expect(screen.getByText(position)).toBeTruthy();
});

async function playLinkedAttackPastSegment(
  onPlayFromHere?: (position: ReplayPosition, opponent: ReplayPracticeOpponent) => void,
) {
  vi.useFakeTimers();
  const segment = {
    id: "n1",
    matchId: "ending",
    frameIndex: 1,
    turn: 0,
    text: "Attack line",
    title: "Attack start",
    category: "combo",
    endFrameIndex: 3,
    createdAt: 1,
    updatedAt: 1,
  };
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async () =>
      Response.json({ markers: [], notes: [segment], canAnnotate: true, ownReplayIds: [] }),
    ),
  );
  const replay = buildReplay();
  const first = replay.frames[0]!;
  const attack = {
    seat: 0,
    attackerPermanentId: "attacker",
    target: { kind: "player" },
    batch: "attack",
    stateVersion: 1,
  };
  const attackEvents = [
    { ...attack, kind: "attackDeclared", seq: 2 },
    { ...attack, kind: "attackEnded", seq: 5 },
  ];
  const frames = Array.from({ length: 6 }, (_, index) => ({
    ...first,
    atMs: index * 1000,
    state: {
      ...first.state,
      stateVersion: index + 1,
      memory: index,
      turnCount: index < 4 ? 1 : 2,
    } as unknown as GameState,
    events: attackEvents.filter((event) => event.seq === index),
  })) as unknown as MatchReplay["frames"];
  const deck = { deckName: "Starter", mainDeck: [], eggDeck: [] };
  renderPlayer({ ...replay, frames, frameCount: frames.length, decks: [deck, deck] }, undefined, onPlayFromHere);
  await act(() => vi.advanceTimersByTimeAsync(0));
  fireEvent.click(screen.getByRole("button", { name: /Attack start/ }));
  await act(() => vi.advanceTimersByTimeAsync(1000));
  expect(screen.getByText("Action 2 of 6")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Play" }));
  for (let step = 0; step < 100 && !screen.queryByText("Action 4 of 6"); step++) {
    await act(() => vi.advanceTimersByTimeAsync(50));
  }
  playback.idle = false;
}

it.each(["effect", "board"])("cuts a linked attack when the next %s passes the opened segment", async (signal) => {
  await playLinkedAttackPastSegment();
  const present = (stateVersion: number) => {
    if (signal === "effect") {
      playback.probe?.onStep?.({
        phase: "started",
        step: { id: "beat", track: "effectUnit" },
        batch: { batchId: "attack", stateVersion },
      } as unknown as Parameters<NonNullable<PresentationProbe["onStep"]>>[0]);
      return;
    }
    playback.probe?.onBoard?.({
      live: { stateVersion: 6 },
      displayed: { stateVersion },
    } as unknown as Parameters<NonNullable<PresentationProbe["onBoard"]>>[0]);
  };
  await act(() => vi.advanceTimersByTimeAsync(500));
  expect(screen.getByRole("button", { name: "Pause" })).toBeTruthy();
  present(4);
  await act(() => vi.advanceTimersByTimeAsync(100));
  expect(screen.getByRole("button", { name: "Pause" })).toBeTruthy();
  present(5);
  await act(() => vi.advanceTimersByTimeAsync(100));
  expect(screen.getByRole("button", { name: "Play" })).toBeTruthy();
  expect(screen.getByText("Action 4 of 6")).toBeTruthy();
});

it("starts practice and marks the history at the shown action of a paused linked attack", async () => {
  const onPlayFromHere = vi.fn<(position: ReplayPosition, opponent: ReplayPracticeOpponent) => void>();
  await playLinkedAttackPastSegment(onPlayFromHere);
  fireEvent.click(screen.getByRole("button", { name: "Pause" }));
  expect(screen.getByText("Action 4 of 6")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Play from here" }));
  expect(onPlayFromHere).toHaveBeenLastCalledWith(expect.objectContaining({ memory: 3 }), "bot");
  fireEvent.click(screen.getByRole("button", { name: "Show action history" }));
  const current = document.querySelector('.replay-history [aria-current="step"] .replay-history__number');
  expect(current?.textContent).toBe("4");
});

it.each([
  ["flipping the board", () => fireEvent.click(screen.getByRole("button", { name: "Flip board" }))],
  [
    "hiding the hands",
    () => fireEvent.change(screen.getByRole("combobox", { name: "Recorded hand" }), { target: { value: "hide" } }),
  ],
])("keeps the shown action of a paused linked attack when %s", async (_change, apply) => {
  await playLinkedAttackPastSegment();
  fireEvent.click(screen.getByRole("button", { name: "Pause" }));
  apply();
  expect(screen.getByText("Action 4 of 6")).toBeTruthy();
});

it.each([
  ["Next action", "Action 5 of 6"],
  ["Go to end", "Action 6 of 6"],
])("continues a paused linked attack loaded through the last action with %s", async (control, position) => {
  await playLinkedAttackPastSegment();
  fireEvent.click(screen.getByRole("button", { name: "Pause" }));
  expect(screen.getByText("Action 4 of 6")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: control }));
  await act(() => vi.advanceTimersByTimeAsync(500));
  expect(screen.getByText(position)).toBeTruthy();
});

it("selects the turn of the shown action of a paused linked attack", async () => {
  await playLinkedAttackPastSegment();
  fireEvent.click(screen.getByRole("button", { name: "Pause" }));
  expect(screen.getByText("Action 4 of 6")).toBeTruthy();
  expect(screen.getByRole<HTMLSelectElement>("combobox", { name: "Turn" }).value).toBe("0");
});
