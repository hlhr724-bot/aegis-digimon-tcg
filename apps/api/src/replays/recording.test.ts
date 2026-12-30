import { gunzipSync } from "node:zlib";
import { ArraySchema } from "@colyseus/schema";
import {
  CardInstance,
  DigivolveRoute,
  GameState,
  PendingDecision,
  PlayerState,
  Permanent,
  CombatWindow,
  SecurityCardView,
  type MatchReplay,
  type SequencedServerEvent,
} from "@aegis/shared";
import { describe, expect, it } from "vitest";
import { decodeReplayFrames } from "@aegis/shared/replays/decodeReplayFrames";
import { MAX_REPLAY_FRAMES } from "@aegis/shared/replays";
import { projectReplay, recordingState, ReplayRecording } from "./recording.js";
import { replayDownload } from "./download.js";

function readFile(json: string): MatchReplay {
  const replay = JSON.parse(json) as MatchReplay;
  return { ...replay, frames: decodeReplayFrames(replay.frames) };
}

function card(id: string, ownerSeat: 0 | 1, faceUp = true): CardInstance {
  return Object.assign(new CardInstance(), {
    instanceId: `${ownerSeat}-${id}`,
    cardId: id,
    artId: id,
    ownerSeat,
    faceUp,
  });
}
function state(): GameState {
  const result = new GameState();
  result.players = new ArraySchema(
    ...([0, 1] as const).map((seat) => {
      const player = Object.assign(new PlayerState(), {
        seat,
        displayName: `Player ${seat}`,
        sessionId: `private-session-${seat}`,
      });
      player.hand.push(card(`hand-${seat}`, seat));
      player.deck.push(card(`deck-${seat}`, seat));
      player.eggDeck.push(card(`egg-${seat}`, seat));
      player.security.push(card(`security-${seat}`, seat, false));
      player.handCount = player.deckCount = player.securityCount = player.eggDeckCount = 1;
      return player;
    }),
  );
  result.roomCode = result.spectatorCode = "SECRET";
  result.pendingDecision = Object.assign(new PendingDecision(), {
    seat: 1,
    decisionId: "private",
    payloadJson: '{"cardId":"secret-decision"}',
  });
  result.combatWindow = Object.assign(new CombatWindow(), { eligibleCountersJson: '[{"effectKey":"secret-counter"}]' });
  result.stateVersion = 1;
  return result;
}
const event = (kind: "matchStarted" | "gameOver", seq: number): SequencedServerEvent =>
  kind === "matchStarted"
    ? { kind, firstSeat: 0, seq, batch: `b${seq}`, stateVersion: seq }
    : {
        kind,
        result: { outcome: "win", winnerSeat: 0 },
        reason: "surrender",
        seq,
        batch: `b${seq}`,
        stateVersion: seq,
      };
function finishedRecording(): ReplayRecording {
  const recording = new ReplayRecording(100);
  const game = state();
  recording.capture(game, [event("matchStarted", 1)], 100);
  game.players[0]!.hand[0]!.cardId = "changed-later";
  game.memory = 7;
  game.stateVersion = 2;
  game.gameOver = true;
  game.winnerSeat = 0;
  recording.capture(game, [event("gameOver", 2)], 200);
  return recording;
}

describe("portable participant replay", () => {
  it("captures immutable initial and terminal frames, and never exports incomplete games", () => {
    const recording = new ReplayRecording();
    recording.capture(state(), [event("matchStarted", 1)]);
    expect(recording.complete("casual")).toBeUndefined();
    const replay = finishedRecording().complete("casual", 200)!;
    expect(replay.frames).toHaveLength(2);
    expect(replay.frames[0]!.state.players[0]!.hand[0]!.cardId).toBe("hand-0");
    expect(replay.frames.map((frame) => frame.atMs)).toEqual([0, 100]);
    expect(replay.frames[1]!.state).toMatchObject({ memory: 7, gameOver: true, winnerSeat: 0 });
  });
  it("exports independent gzip files with both recorded hands and no private piles or prompts", async () => {
    const recording = finishedRecording();
    const files = await Promise.all(
      ([0, 1] as const).map((seat) => replayDownload(recording.participantFile("casual", seat, 200)!, seat)),
    );
    const read = (index: number): MatchReplay => {
      const file = files[index]!;
      if (file.kind !== "ready") throw new Error("Replay should be ready");
      return readFile(gunzipSync(Buffer.from(file.data, "base64")).toString());
    };
    for (const seat of [0, 1] as const) {
      const replay = read(seat);
      expect(replay.visibleHandSeats).toEqual([0, 1]);
      expect(replay.viewerSeat).toBe(seat);
      for (const frame of replay.frames) {
        expect(frame.state.players[seat]!.hand.length).toBe(1);
        expect(frame.state.players[1 - seat]!.hand.length).toBe(1);
        expect(frame.state.players[1 - seat]!.handCount).toBe(1);
      }
      expect(JSON.stringify(replay)).not.toMatch(
        /deck-\d|egg-\d|security-\d|SECRET|private-session|secret-decision|secret-counter/,
      );
    }
    expect(recording.complete("casual", 200)!.frames[0]!.state.players[1]!.hand).toHaveLength(1);
  });
  it("assembles each participant file as the projected completed replay", () => {
    const recording = finishedRecording();
    for (const seat of [0, 1] as const) {
      const file = recording.participantFile("ranked", seat, 200)!;
      const expected = projectReplay(recording.complete("ranked", 200)!, seat);
      expect(readFile(file.json)).toEqual(expected);
      const {
        frames: _frames,
        visibleHandSeats: _hands,
        viewerSeat: _seat,
        format: _format,
        version: _version,
        ...summary
      } = expected;
      expect(file.summary).toEqual(summary);
    }
  });
  it("represents each deck by its featured Digimon instead of its last listed card", () => {
    const deck = (mainDeck: string[]) => ({ deckName: "Deck", mainDeck, eggDeck: [] });
    const decks = [deck(["BT1-010", "ST1-11", "BT1-085"]), deck(["ST1-07", "BT1-084", "BT1-090"])] as const;
    expect(finishedRecording().participantFile("casual", 0, 200, [...decks])!.summary.deckIcons).toEqual([
      "ST1-11",
      "BT1-084",
    ]);
  });
  it("has no participant file before the game is over", () => {
    const recording = new ReplayRecording();
    recording.capture(state(), [event("matchStarted", 1)]);
    expect(recording.participantFile("casual", 0)).toBeUndefined();
  });
  it("removes final reveal and eligible counter contents, while retaining revealed gameplay events", () => {
    const game = state();
    const recording = new ReplayRecording(0);
    const hidden = card("face-down-option", 1, false);
    hidden.instanceId = "opaque-facedown-instance";
    hidden.activatableEffectsJson = '{"description":"secret-effect"}';
    game.players[1]!.delayZone.push(hidden);
    game.players[1]!.battleArea.push(
      Object.assign(new Permanent(), { permanentId: "p", controllerSeat: 1, topCard: hidden }),
    );
    game.gameOver = true;
    recording.capture(game, [
      {
        kind: "finalReveal",
        players: [{ seat: 0, hand: [], deck: [{ cardId: "secret-deck", artId: "" }], security: [], eggDeck: [] }],
        seq: 1,
        batch: "b",
        stateVersion: 1,
      },
      {
        kind: "counterWindowOpened",
        attackerPermanentId: "p",
        defendingSeat: 1,
        eligibleCounters: [
          { instanceId: "private-instance", effectKey: "private-effect", description: "private-description" },
        ],
        seq: 2,
        batch: "b",
        stateVersion: 1,
      },
      { kind: "cardRevealed", seat: 0, cardId: "public-card", seq: 3, batch: "b", stateVersion: 1 },
    ]);
    const replay = recording.complete("private")!;
    expect(replay.frames[0]!.events.map((entry) => entry.kind)).toEqual(["counterWindowOpened", "cardRevealed"]);
    expect(JSON.stringify(replay)).not.toMatch(
      /secret-deck|private-instance|private-effect|private-description|face-down-option|secret-effect/,
    );
  });
  it("drops an over-limit recording rather than returning a partial replay", () => {
    const recording = new ReplayRecording();
    const game = state();
    for (let index = 0; index <= MAX_REPLAY_FRAMES; index++) {
      game.stateVersion++;
      recording.capture(game, [], index);
    }
    game.gameOver = true;
    recording.capture(game, []);
    expect(recording.exceededLimit).toBe(true);
    expect(recording.complete("casual")).toBeUndefined();
    expect(recording.participantFile("casual", 0)).toBeUndefined();
  });
});

describe("neutral spectator replay export", () => {
  it("removes every hand in every frame while preserving public events and anonymous names", async () => {
    const recording = finishedRecording();
    const file = recording.spectatorFile({ mode: "casual", hiddenIdentities: [true, false], finishedAt: 200 })!;
    const message = await replayDownload(file, -1);
    expect(message).toMatchObject({ kind: "ready", viewerSeat: -1 });
    const replay = readFile(file.json);
    expect(replay.visibleHandSeats).toEqual([]);
    expect(replay.players).toEqual(["Player 1", "Player 1"]);
    for (const frame of replay.frames) {
      for (const player of frame.state.players) {
        expect(player.hand).toEqual([]);
        expect(player.deck).toEqual([]);
        expect(player.eggDeck).toEqual([]);
        expect(player.security).toEqual([]);
        expect(player.manualInspectionJson).toBe("[]");
      }
      expect(frame.state.players[0]!.displayName).toBe("Player 1");
      expect(frame.state.players[0]!.avatarId).toBe("");
    }
    expect(replay.frames.flatMap((frame) => frame.events).map((entry) => entry.kind)).toEqual([
      "matchStarted",
      "gameOver",
    ]);
    expect(file.json).not.toContain("hand-0");
    expect(file.json).not.toContain("hand-1");
    expect(file.json).not.toContain("changed-later");
    expect(file.json).not.toContain("secret-decision");
    expect(file.json).not.toContain("private-session");
  });
});

describe("spectator replay hands", () => {
  it("keeps the recorded hand of each seat that shares its deck and is not anonymous", () => {
    const recording = finishedRecording();
    const deck = { deckName: "Shared", mainDeck: ["hand-1"], eggDeck: [] };
    const file = recording.spectatorFile({
      mode: "casual",
      hiddenIdentities: [false, false],
      decks: [null, deck],
      finishedAt: 200,
    })!;
    const replay = readFile(file.json);
    expect(replay.viewerSeat).toBe(-1);
    expect(replay.visibleHandSeats).toEqual([1]);
    for (const frame of replay.frames) {
      expect(frame.state.players[0]!.hand).toEqual([]);
      expect(frame.state.players[1]!.hand.map((entry) => entry.cardId)).toEqual(["hand-1"]);
    }
    expect(file.json).not.toContain("hand-0");
  });

  it("removes the hand of an anonymous seat even when its deck is shared", () => {
    const recording = finishedRecording();
    const deck = { deckName: "Shared", mainDeck: ["hand-1"], eggDeck: [] };
    const file = recording.spectatorFile({
      mode: "casual",
      hiddenIdentities: [false, true],
      decks: [deck, deck],
      finishedAt: 200,
    })!;
    const replay = readFile(file.json);
    expect(replay.visibleHandSeats).toEqual([0]);
    expect(replay.frames.every((frame) => frame.state.players[1]!.hand.length === 0)).toBe(true);
    expect(replay.frames[0]!.state.players[0]!.hand).toHaveLength(1);
  });
});

describe("recorded frame state", () => {
  it("keeps every serialized schema field except hidden zones and the open decision", () => {
    const game = state();
    const faceUp = card("battle", 0);
    game.players[0]!.battleArea.push(
      Object.assign(new Permanent(), { permanentId: "p0", controllerSeat: 0, topCard: faceUp }),
    );
    game.players[0]!.trash.push(card("trash", 0));
    const full = JSON.parse(JSON.stringify(game.toJSON()));
    const recorded = JSON.parse(JSON.stringify(recordingState(game)));

    const { pendingDecision: _decision, combatWindow: _window, ...publicFields } = full;
    expect(Object.keys(recorded).sort()).toEqual(Object.keys(publicFields).sort());
    for (const seat of [0, 1]) {
      const player = recorded.players[seat];
      expect(Object.keys(player).sort()).toEqual(Object.keys(full.players[seat]).sort());
      expect([player.deck, player.eggDeck, player.security]).toEqual([[], [], []]);
      expect(player.hand).toEqual(full.players[seat].hand);
      expect(player.battleArea).toEqual(full.players[seat].battleArea);
      expect(player.trash).toEqual(full.players[seat].trash);
    }
    expect(recorded.memory).toBe(full.memory);
  });
});

describe("frames recorded after earlier frames", () => {
  function recordSteps(steps: readonly ((game: GameState) => GameState | void)[]) {
    const recording = new ReplayRecording(0);
    let game = state();
    const expected: unknown[] = [];
    const captureFrame = () => {
      expected.push(JSON.parse(JSON.stringify(recordingState(game))));
      recording.capture(game, [], expected.length);
    };
    captureFrame();
    for (const step of steps) {
      game = step(game) ?? game;
      captureFrame();
    }
    game.gameOver = true;
    captureFrame();
    const frames = recording.complete("casual")!.frames.map((frame) => JSON.parse(JSON.stringify(frame.state)));
    return { frames, expected };
  }

  it("matches a full copy of the state after nested, zone and identity changes", () => {
    const { frames, expected } = recordSteps([
      () => undefined,
      (game) => {
        const route = Object.assign(new DigivolveRoute(), {
          permanentId: "p0",
          alternateRequirementIndex: -1,
          projectedCost: 3,
        });
        game.players[0]!.hand[0]!.digivolveRoutes.push(route);
      },
      (game) => {
        game.players[0]!.hand[0]!.digivolveRoutes[0]!.projectedCost = 1;
      },
      (game) => {
        game.players[0]!.trash.push(card("trash-a", 0), card("trash-b", 0));
      },
      (game) => {
        game.players[0]!.trash.shift();
      },
      (game) => {
        game.players[0]!.battleArea.push(
          Object.assign(new Permanent(), { permanentId: "p0", controllerSeat: 0, topCard: card("top", 0) }),
        );
      },
      (game) => {
        game.players[0]!.battleArea[0]!.stack.push(card("source", 0));
      },
      (game) => {
        game.players[0]!.battleArea[0]!.stack[0]!.cardId = "renamed";
      },
      (game) => {
        game.players[0]!.battleArea.pop();
      },
      () => {
        const restored = state();
        restored.memory = 3;
        return restored;
      },
    ]);
    expect(frames).toEqual(expected);
  });

  it("hides a recorded hand card once it is face down in a public zone and shows it when it flips up", () => {
    const { frames } = recordSteps([
      (game) => {
        const moved = game.players[0]!.hand.pop()!;
        moved.faceUp = false;
        game.players[0]!.delayZone.push(moved);
      },
      (game) => {
        game.players[0]!.delayZone[0]!.faceUp = true;
      },
      (game) => {
        game.players[0]!.delayZone[0]!.faceUp = false;
      },
    ]);
    expect(frames[0].players[0].hand[0].cardId).toBe("hand-0");
    expect(frames.slice(1, 4).map((frame) => frame.players[0].delayZone[0].cardId)).toEqual(["", "hand-0", ""]);
  });

  it("hides a security card's identity again after it turns face down", () => {
    const { frames } = recordSteps([
      (game) => {
        const view = Object.assign(new SecurityCardView(), { instanceId: "s", cardId: "seen", artId: "seen" });
        view.faceUp = true;
        game.players[1]!.securityView.push(view);
      },
      (game) => {
        game.players[1]!.securityView[0]!.faceUp = false;
      },
    ]);
    expect(frames.slice(1, 3).map((frame) => frame.players[1].securityView[0].cardId)).toEqual(["seen", ""]);
  });
});

describe("replay decisions", () => {
  const decision = (seat: 0 | 1) => ({
    request: { decisionId: `d${seat}`, seat, kind: "optional" as const, promptText: `prompt-${seat}` },
    response: { kind: "optional" as const, accept: true },
  });
  function recordingWithDecisions(): ReplayRecording {
    const recording = new ReplayRecording(100);
    const game = state();
    recording.capture(game, [event("matchStarted", 1)], 100);
    recording.recordDecision(decision(0));
    recording.recordDecision(decision(1));
    game.stateVersion = 2;
    game.gameOver = true;
    game.winnerSeat = 0;
    recording.capture(game, [event("gameOver", 2)], 200);
    return recording;
  }

  it("keeps each answered decision with the frame its answer closed", () => {
    const replay = readFile(recordingWithDecisions().participantFile("casual", 0, 200)!.json);
    expect(replay.frames[0]!.decisions).toBeUndefined();
    expect(replay.frames[1]!.decisions).toEqual([decision(0), decision(1)]);
  });

  it("drops the decisions of a spectator file's closed seats", () => {
    const deck = { deckName: "Shared", mainDeck: [], eggDeck: [] };
    const file = recordingWithDecisions().spectatorFile({
      mode: "casual",
      hiddenIdentities: [false, false],
      decks: [deck, null],
      finishedAt: 200,
    })!;
    expect(readFile(file.json).frames[1]!.decisions).toEqual([decision(0)]);
    expect(file.json).not.toContain("prompt-1");
  });

  it("pairs a combat answer with the prompt that asked it, and a mulligan with no prompt", () => {
    const recording = new ReplayRecording(100);
    const game = state();
    const blockWindow: SequencedServerEvent = {
      kind: "blockWindowOpened",
      attackerPermanentId: "attacker",
      eligibleBlockerIds: ["blocker"],
      seq: 2,
      batch: "b2",
      stateVersion: 2,
    };
    recording.capture(game, [event("matchStarted", 1)], 100);
    recording.recordAction(1, { type: "mulligan", keep: true });
    recording.capture(game, [blockWindow], 150);
    recording.recordAction(1, { type: "declareBlock", blockerPermanentId: "blocker" });
    recording.recordAction(1, { type: "declineBlock" });
    game.gameOver = true;
    recording.capture(game, [event("gameOver", 3)], 200);

    const frames = readFile(recording.participantFile("casual", 0, 200)!.json).frames;
    expect(frames[1]!.decisions).toEqual([{ seat: 1, answer: { type: "mulligan", keep: true } }]);
    expect(frames[2]!.decisions).toEqual([
      { seat: 1, answer: { type: "declareBlock", blockerPermanentId: "blocker" }, prompt: blockWindow },
      { seat: 1, answer: { type: "declineBlock" } },
    ]);
  });
});

describe("hidden cards of a finished match", () => {
  const deck = { deckName: "Shared", mainDeck: ["deck-0"], eggDeck: [] };

  function recordDraw(): ReplayRecording {
    const recording = new ReplayRecording(0);
    const game = state();
    const player = game.players[0]!;
    player.deck.push(card("second", 0), card("third", 0));
    recording.capture(game, [event("matchStarted", 1)], 0);
    game.stateVersion = 2;
    recording.capture(game, [], 1);
    player.hand.push(player.deck.shift()!);
    player.security.push(card("recovered", 0, false));
    game.stateVersion = 3;
    recording.capture(game, [], 2);
    game.stateVersion = 4;
    game.gameOver = true;
    recording.capture(game, [event("gameOver", 4)], 3);
    return recording;
  }

  it("records each new order of the hidden zones once", () => {
    const [mine] = readFile(recordDraw().participantFile("casual", 0, 4, [deck, deck], true)!.json).hiddenCards!;
    const names = (indexes?: number[]) => indexes?.map((index) => mine.cards[index]!.cardId);
    expect(
      mine.changes.map(({ frame, deck: order, eggDeck, security }) =>
        [frame, order, eggDeck, security].map((zone) => (Array.isArray(zone) ? names(zone) : zone)),
      ),
    ).toEqual([
      [0, ["deck-0", "second", "third"], ["egg-0"], ["security-0"]],
      [2, ["second", "third"], undefined, ["security-0", "recovered"]],
    ]);
  });

  it.each([
    { reason: "the room does not reveal them", decks: [deck, deck], reveals: undefined },
    { reason: "one player does not share the deck", decks: [deck, null], reveals: true },
  ] as const)("leaves them out when $reason", ({ decks, reveals }) => {
    const recording = recordDraw();
    const files = [
      recording.participantFile("casual", 0, 4, [...decks], reveals)!,
      recording.spectatorFile({
        mode: "casual",
        hiddenIdentities: [false, false],
        decks: [...decks],
        revealsHiddenCards: reveals,
      })!,
    ];
    for (const { json } of files) {
      expect(json).not.toMatch(/hiddenCards|"second"|"third"|"recovered"/);
    }
  });

  it("leaves them out for spectators when a player is anonymous, and never puts them in the summary", () => {
    const file = (hiddenIdentities: boolean[]) =>
      recordDraw().spectatorFile({ mode: "casual", hiddenIdentities, decks: [deck, deck], revealsHiddenCards: true })!;
    expect(file([false, true]).json).not.toContain("hiddenCards");
    expect(readFile(file([false, false]).json).hiddenCards).toHaveLength(2);
    expect(file([false, false]).summary).not.toHaveProperty("hiddenCards");
  });

  it("exports nothing before the match ends", () => {
    const recording = new ReplayRecording(0);
    recording.capture(state(), [event("matchStarted", 1)], 0);
    expect(recording.participantFile("casual", 0, 4, [deck, deck], true)).toBeUndefined();
    expect(
      recording.spectatorFile({
        mode: "casual",
        hiddenIdentities: [false, false],
        decks: [deck, deck],
        revealsHiddenCards: true,
      }),
    ).toBeUndefined();
  });
});
