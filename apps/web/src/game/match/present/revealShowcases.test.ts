import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Seat, ServerEvent } from "@aegis/shared";
import { createAnimationQueue, type AnimationStep, type AnimationStepContext } from "../../animationQueue";
import { Side } from "../../side";
import { REVEAL_SHOWCASE_TOTAL_MS } from "../../timings";
import { CueTrack } from "../enums";
import { createPresentationGate } from "../presentationGate";
import type { DrawFlightCard } from "../types";
import { collectBatchAnnouncements, createDiscardedSourceResolution } from "./announcements";
import { enqueueRevealShowcases, revealShowcasesFromEvents, type RevealShowcase } from "./revealShowcases";

const VIEWER = 0;
const OPPONENT = 1;

/** The production batch that went unseen: the opponent's P-104 revealing its top 2 cards. */
const opponentReveal: ServerEvent[] = [
  { kind: "cardRevealed", seat: OPPONENT, cardId: "BT4-109", artId: "BT4-109", sourceCardId: "P-104" },
  { kind: "cardRevealed", seat: OPPONENT, cardId: "BT17-077", artId: "BT17-077", sourceCardId: "P-104" },
];

function keys() {
  let key = 0;
  return () => (key += 1);
}

function liveContext(overrides: Partial<AnimationStepContext> = {}): AnimationStepContext & { waited: number[] } {
  const waited: number[] = [];
  return {
    waited,
    wait: async (ms: number) => {
      waited.push(ms);
    },
    cancelled: false,
    mode: "live",
    skipping: false,
    ...overrides,
  };
}

function enqueued(
  showcases: readonly RevealShowcase[],
  gate = createPresentationGate(),
  clearRevealShowcase?: (key: number) => void,
) {
  const steps: AnimationStep[] = [];
  const shown: (RevealShowcase | null)[] = [];
  let current: RevealShowcase | null = null;
  const queue = createAnimationQueue();
  enqueueRevealShowcases({
    queue,
    showcases,
    causingEffectGate: gate,
    setRevealShowcase: (next) => {
      current = typeof next === "function" ? next(current) : next;
      shown.push(current);
    },
    enqueue: (step) => steps.push(step),
    clearRevealShowcase,
  });
  return { steps, shown, queue };
}

describe("revealShowcasesFromEvents", () => {
  it("groups one effect's reveals into one showcase, in reveal order", () => {
    expect(revealShowcasesFromEvents(opponentReveal, VIEWER, keys())).toEqual([
      {
        key: 1,
        seat: OPPONENT,
        sourceCardId: "P-104",
        eventIndices: [0, 1],
        cards: [
          { cardId: "BT4-109", artId: "BT4-109" },
          { cardId: "BT17-077", artId: "BT17-077" },
        ],
      },
    ]);
  });

  it("shows a spectator the reveals of both seats", () => {
    const seatReveal = (seat: Seat): ServerEvent => ({ kind: "cardRevealed", seat, cardId: "BT1-009" });
    const showcases = revealShowcasesFromEvents([seatReveal(VIEWER), seatReveal(OPPONENT)], undefined, keys());
    expect(showcases.map((showcase) => showcase.seat)).toEqual([VIEWER, OPPONENT]);
  });

  it("starts a new showcase when a different effect reveals", () => {
    const showcases = revealShowcasesFromEvents(
      [...opponentReveal, { kind: "cardRevealed", seat: OPPONENT, cardId: "BT1-009", sourceCardId: "EX3-029" }],
      VIEWER,
      keys(),
    );
    expect(showcases.map((showcase) => [showcase.sourceCardId, showcase.cards.length])).toEqual([
      ["P-104", 2],
      ["EX3-029", 1],
    ]);
  });

  it("leaves the viewer's own reveals and every other event alone", () => {
    const fresh: ServerEvent[] = [
      { kind: "cardRevealed", seat: VIEWER, cardId: "BT4-109", sourceCardId: "P-104" },
      { kind: "cardsMoved", instanceIds: ["s1-35"], from: "various", to: "deckBottom", seat: OPPONENT },
    ];
    expect(revealShowcasesFromEvents(fresh, VIEWER, keys())).toEqual([]);
  });

  it("replays an earlier reveal as an outcome row once the opponent takes from it", () => {
    const takenMove: ServerEvent = {
      kind: "cardsMoved",
      instanceIds: ["taken"],
      from: "deck",
      to: "hand",
      handAddition: "transfer",
      seat: OPPONENT,
      cardIds: ["BT17-077"],
      artIds: ["BT17-077"],
    };
    const recentReveals = new Map();
    const nextKey = keys();
    revealShowcasesFromEvents(opponentReveal, VIEWER, nextKey, recentReveals);

    expect(revealShowcasesFromEvents([takenMove], VIEWER, nextKey, recentReveals)).toEqual([
      {
        key: 2,
        seat: OPPONENT,
        sourceCardId: "P-104",
        cards: [
          { cardId: "BT4-109", artId: "BT4-109", taken: false },
          { cardId: "BT17-077", artId: "BT17-077", taken: true },
        ],
        eventIndices: [0],
        outcome: true,
      },
    ]);
    expect(recentReveals.get(OPPONENT)?.outcome).toBe(true);
  });

  it("forgets the outcome row when the rest goes to the deck bottom in a later batch", () => {
    const recentReveals = new Map();
    const nextKey = keys();
    const take: ServerEvent = {
      kind: "cardsMoved",
      instanceIds: ["taken"],
      from: "deck",
      to: "hand",
      handAddition: "transfer",
      seat: OPPONENT,
      cardIds: ["BT17-077"],
    };
    revealShowcasesFromEvents([...opponentReveal, take], VIEWER, nextKey, recentReveals);
    const later = revealShowcasesFromEvents(
      [
        { kind: "phaseChanged", phase: "main", turnSeat: OPPONENT } as ServerEvent,
        {
          kind: "cardsMoved",
          instanceIds: ["rest"],
          from: "various",
          to: "deckBottom",
          seat: OPPONENT,
          cardIds: ["BT4-109"],
        },
      ],
      VIEWER,
      nextKey,
      recentReveals,
    );

    expect(later).toEqual([]);
    expect(recentReveals.size).toBe(0);
  });

  it("marks each card of a two-part pick in the same outcome row", () => {
    const fresh: ServerEvent[] = [
      ...opponentReveal,
      {
        kind: "cardsMoved",
        instanceIds: ["first"],
        from: "deck",
        to: "hand",
        handAddition: "transfer",
        seat: OPPONENT,
        cardIds: ["BT4-109"],
      },
      {
        kind: "cardsMoved",
        instanceIds: ["second"],
        from: "deck",
        to: "hand",
        handAddition: "transfer",
        seat: OPPONENT,
        cardIds: ["BT17-077"],
      },
    ];
    const showcases = revealShowcasesFromEvents(fresh, VIEWER, keys(), new Map());

    expect(showcases.map((showcase) => [showcase.outcome ?? false, showcase.cards.map((card) => card.taken)])).toEqual([
      [false, [undefined, undefined]],
      [true, [true, true]],
    ]);
  });

  it("covers the rest of the row going to the deck bottom, but not other deck moves", () => {
    const take: ServerEvent = {
      kind: "cardsMoved",
      instanceIds: ["taken"],
      from: "deck",
      to: "hand",
      handAddition: "transfer",
      seat: OPPONENT,
      cardIds: ["BT17-077"],
    };
    const bottom = (cardIds: string[]): ServerEvent => ({
      kind: "cardsMoved",
      instanceIds: cardIds.map((_, index) => `rest-${index}`),
      from: "various",
      to: "deckBottom",
      seat: OPPONENT,
      cardIds,
    });
    const outcomeIndices = (fresh: ServerEvent[]) =>
      revealShowcasesFromEvents(fresh, VIEWER, keys(), new Map()).find((showcase) => showcase.outcome)?.eventIndices;

    expect(outcomeIndices([...opponentReveal, take, bottom(["BT4-109"])])).toEqual([2, 3]);
    expect(outcomeIndices([...opponentReveal, take, bottom(["BT17-077"])])).toEqual([2]);
    expect(outcomeIndices([...opponentReveal, take, bottom(["BT4-109", "BT4-109"])])).toEqual([2]);
  });

  it("shows taken cards alone when no reveal of theirs matches", () => {
    const fresh: ServerEvent[] = [
      {
        kind: "cardsMoved",
        instanceIds: ["taken"],
        from: "trash",
        to: "hand",
        handAddition: "transfer",
        seat: OPPONENT,
        cardIds: ["BT1-009"],
      },
    ];
    expect(revealShowcasesFromEvents(fresh, VIEWER, keys(), new Map())).toEqual([
      { key: 1, seat: OPPONENT, cards: [{ cardId: "BT1-009", taken: true }], eventIndices: [0], outcome: true },
    ]);
  });

  it("shows a deck card a security effect added to hand, but not the checked security card itself", () => {
    const fresh: ServerEvent[] = [
      {
        kind: "cardsMoved",
        instanceIds: ["checked"],
        from: "security",
        to: "hand",
        handAddition: "transfer",
        seat: OPPONENT,
        cardIds: ["BT1-009"],
        fromSecurityCheck: true,
      },
      ...opponentReveal,
      {
        kind: "cardsMoved",
        instanceIds: ["searched"],
        from: "deck",
        to: "hand",
        handAddition: "transfer",
        seat: OPPONENT,
        cardIds: ["BT4-109"],
      },
    ];
    expect(
      revealShowcasesFromEvents(fresh, VIEWER, keys(), new Map()).map((showcase) => [
        showcase.outcome ?? false,
        showcase.cards.map((card) => [card.cardId, card.taken]),
      ]),
    ).toEqual([
      [
        false,
        [
          ["BT4-109", undefined],
          ["BT17-077", undefined],
        ],
      ],
      [
        true,
        [
          ["BT4-109", true],
          ["BT17-077", false],
        ],
      ],
    ]);
  });

  it("leaves private hand additions, the viewer's own and field bounces out of the taken showcase", () => {
    const fresh: ServerEvent[] = [
      { kind: "cardsMoved", instanceIds: ["draw"], from: "deck", to: "hand", handAddition: "draw", seat: OPPONENT },
      {
        kind: "cardsMoved",
        instanceIds: ["mine"],
        from: "deck",
        to: "hand",
        handAddition: "transfer",
        seat: VIEWER,
        cardIds: ["BT1-009"],
      },
      {
        kind: "cardsMoved",
        instanceIds: ["bounced"],
        from: "battleArea",
        to: "hand",
        handAddition: "transfer",
        seat: OPPONENT,
        cardIds: ["BT1-009"],
        returnedPermanents: [{ permanentId: "p1", instanceId: "bounced", cardId: "BT1-009", seat: OPPONENT }],
      },
    ];
    expect(revealShowcasesFromEvents(fresh, VIEWER, keys())).toEqual([]);
  });
});

describe("enqueueRevealShowcases", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  it("holds the revealed cards centre-stage once the causing clause has been read", async () => {
    const gate = createPresentationGate();
    const [showcase] = revealShowcasesFromEvents(opponentReveal, VIEWER, keys());
    const { steps, shown } = enqueued([showcase!], gate);
    expect(steps.map(({ id, track }) => ({ id, track }))).toEqual([
      { id: "reveal-showcase-1", track: CueTrack.CenterStage },
    ]);

    const context = liveContext({ wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)) });
    const running = steps[0]!.run(context);
    await Promise.resolve();
    expect(shown).toEqual([]);
    gate.release();
    await vi.advanceTimersByTimeAsync(REVEAL_SHOWCASE_TOTAL_MS + 16);
    await running;

    expect(shown.filter((entry) => entry !== null)).toEqual([showcase]);
    expect(shown.at(-1)).toBeNull();
  });

  it("hands the row's clear to its owner on schedule instead of waiting for the viewer", async () => {
    const [showcase] = revealShowcasesFromEvents(opponentReveal, VIEWER, keys());
    const gate = createPresentationGate();
    gate.release();
    const cleared: number[] = [];
    const { steps, shown } = enqueued([showcase!], gate, (key) => cleared.push(key));
    const context = liveContext({ wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)) });
    const running = steps[0]!.run(context);

    await vi.advanceTimersByTimeAsync(REVEAL_SHOWCASE_TOTAL_MS + 16);
    await running;
    expect(shown.at(-1)).toEqual(showcase);
    expect(cleared).toContain(showcase!.key);
  });

  it.each([
    ["a replay", { mode: "replay" as const }],
    ["a drained queue", { mode: "drain" as const }],
    ["a fast-forward", { skipping: true }],
  ])("draws nothing under %s", async (_label, overrides) => {
    const [showcase] = revealShowcasesFromEvents(opponentReveal, VIEWER, keys());
    const { steps, shown } = enqueued([showcase!]);
    await steps[0]!.run(liveContext(overrides));
    expect(shown).toEqual([]);
  });
});

function announce(
  fresh: readonly ServerEvent[],
  discardedSourceResolution?: (event: ServerEvent) => string | undefined,
  showcasedEventIndices?: ReadonlySet<number>,
) {
  const flights: { side: Side; card?: DrawFlightCard }[] = [];
  const result = collectBatchAnnouncements({
    fresh,
    discardedSourceResolution,
    viewerSeat: VIEWER,
    state: undefined,
    now: 0,
    showcasePlays: true,
    ...(showcasedEventIndices ? { showcasedEventIndices } : {}),
    attackLeadInMs: 0,
    securityReveal: undefined,
    revealOnStageRef: { current: null },
    pendingDigivolutionDrawRef: { current: new Map() },
    arrivalPresentations: new Map(),
    eventDrawCountsRef: { current: {} },
    sidePanelLookupRef: {
      current: { cardId: () => undefined, artId: () => undefined, seat: () => undefined },
    },
    sidePanelSequenceRef: { current: 0 },
    noticeSequenceRef: { current: 0 },
    securityEffectPendingRef: { current: false },
    securityClausesReadRef: { current: new Set() },
    launchDrawFlight: (side, _burst, _delayMs, card) => flights.push({ side, ...(card ? { card } : {}) }),
    launchDeckToUnderFlight: () => {},
  });
  return { flights, panels: result.opened, panelAt: result.panelAt };
}

describe("collectBatchAnnouncements: reveals and public hand additions", () => {
  it("opens no narration panel for the opponent's reveals", () => {
    expect(announce(opponentReveal).panels).toEqual([]);
  });

  it("leaves the reveal and the card taken from it to the centre row", () => {
    const taken: ServerEvent = {
      kind: "cardsMoved",
      instanceIds: ["s1-27"],
      from: "various",
      to: "hand",
      cardIds: ["BT17-077"],
      artIds: ["BT17-077"],
      seat: OPPONENT,
    };
    const fresh = [...opponentReveal, taken];
    const showcased = new Set(revealShowcasesFromEvents(fresh, VIEWER, keys()).flatMap((row) => row.eventIndices));
    expect(announce(fresh).panels.length).toBeGreaterThan(0);
    expect(announce(fresh, undefined, showcased).panels).toEqual([]);
  });

  it("flies a card taken from a reveal into the opponent's hand face-up", () => {
    const added: ServerEvent = {
      kind: "cardsMoved",
      instanceIds: ["s1-27"],
      from: "various",
      to: "hand",
      cardIds: ["BT17-077"],
      artIds: ["BT17-077"],
      seat: OPPONENT,
    };
    expect(announce([added]).flights).toEqual([
      { side: Side.Opponent, card: { cardId: "BT17-077", artId: "BT17-077" } },
    ]);
  });

  it("keeps a hidden draw a card back", () => {
    const drawn: ServerEvent = { kind: "cardsMoved", instanceIds: ["s1-40"], from: "deck", to: "hand", seat: OPPONENT };
    expect(announce([drawn]).flights).toEqual([{ side: Side.Opponent }]);
  });

  it("leaves an unnamed hand addition from anywhere but the deck to the hand watcher", () => {
    const returned: ServerEvent = {
      kind: "cardsMoved",
      instanceIds: ["s1-41"],
      from: "various",
      to: "hand",
      seat: OPPONENT,
    };
    expect(announce([returned]).flights).toEqual([]);
  });
});

describe("trashed sources across Digimon", () => {
  function source(host: string, cardId: string, sourceCardId = "BT16-085"): ServerEvent {
    return {
      kind: "cardsMoved",
      instanceIds: [host],
      cardIds: [cardId],
      seat: OPPONENT,
      from: "various",
      to: "trash",
      trashedSources: { permanentId: host, hostCardId: "BT1-010", sourceCardId },
    };
  }
  it("shows one ordered panel for three hosts discarded by one effect", () => {
    const result = announce([source("host1", "BT1-001"), source("host2", "BT1-002"), source("host3", "BT1-003")]);
    expect(result.panels).toHaveLength(1);
    expect(result.panels[0]).toMatchObject({
      titleKey: "panel.trashedDigivolutionCards",
      ordered: true,
      cards: [
        { cardId: "BT1-001", badge: 1 },
        { cardId: "BT1-002", badge: 2 },
        { cardId: "BT1-003", badge: 3 },
      ],
    });
    expect(result.panelAt).toEqual([0]);
  });
  it("keeps different effect sources separate", () => {
    expect(announce([source("host1", "BT1-001"), source("host2", "BT1-002", "EX12-035")]).panels).toHaveLength(2);
  });
  it("keeps separate activations of the same source separate", () => {
    expect(
      announce([
        source("host1", "BT1-001"),
        {
          kind: "effectResolved",
          seat: VIEWER,
          sourceCardId: "BT16-085",
          effectKey: "first",
          description: "First activation",
        },
        source("host2", "BT1-002"),
      ]).panels,
    ).toHaveLength(2);
  });
});

it("assigns separate discarded-source ownership to effects sharing a server batch", () => {
  const tracker = createDiscardedSourceResolution();
  const trigger = {
    kind: "effectTriggered" as const,
    seat: 0 as const,
    sourceCardId: "BT16-085",
    sourceInstanceId: "tamer",
    effectKey: "first",
    description: "Trash sources",
  };
  const move = {
    kind: "cardsMoved" as const,
    from: "various" as const,
    to: "trash" as const,
    seat: 1 as const,
    instanceIds: ["one"],
    cardIds: ["BT1-009"],
    trashedSources: { permanentId: "host", hostCardId: "BT1-018", sourceCardId: "BT16-085" },
  };
  const result = announce(
    [
      trigger,
      move,
      { ...trigger, kind: "effectResolved" },
      { ...trigger, effectKey: "second" },
      { ...move, instanceIds: ["two"] },
    ],
    tracker,
  );
  expect(result.panels).toHaveLength(2);
  expect(result.panels[0]?.resolutionId).not.toBe(result.panels[1]?.resolutionId);
});

it("marks a revealed Tamer material independently from a hand pick across batches", () => {
  const recent = new Map<0 | 1, RevealShowcase>();
  const next = keys();
  revealShowcasesFromEvents(
    [
      ...opponentReveal,
      { kind: "cardsMoved", seat: OPPONENT, from: "deck", to: "hand", cardIds: ["BT4-109"], instanceIds: ["hand"] },
    ],
    VIEWER,
    next,
    recent,
  );
  const move = {
    kind: "cardsMoved",
    from: "deck",
    to: "battleArea",
    seat: OPPONENT,
    instanceIds: ["material"],
    placedUnder: { permanentId: "tamer" },
  } as const;
  expect(revealShowcasesFromEvents([{ ...move, instanceIds: ["private"] }], VIEWER, next, recent)).toEqual([]);
  const rows = revealShowcasesFromEvents(
    [
      {
        ...move,
        instanceIds: ["material"],
        cardIds: ["BT17-077"],
        placedUnder: { permanentId: "tamer", revealedUnderTamer: true },
      },
    ],
    VIEWER,
    next,
    recent,
  );
  expect(rows[0]?.cards).toMatchObject([
    { cardId: "BT4-109", taken: true },
    { cardId: "BT17-077", taken: true, underTamer: true },
  ]);
});

it("shows opponent cards selected from trash and placed under a permanent", () => {
  const rows = revealShowcasesFromEvents(
    [
      {
        kind: "cardsMoved",
        from: "trash",
        to: "battleArea",
        seat: OPPONENT,
        instanceIds: ["from-trash"],
        cardIds: ["ST23-06"],
        placedUnder: { permanentId: "tamer-1" },
      },
    ],
    VIEWER,
    keys(),
    new Map(),
  );
  expect(rows).toEqual([
    {
      key: 1,
      seat: OPPONENT,
      cards: [{ cardId: "ST23-06", taken: true, placedUnder: true }],
      eventIndices: [0],
      outcome: true,
    },
  ]);
});
