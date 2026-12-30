import { describe, expect, it } from "vitest";
import type { MatchReplay } from "@aegis/shared";
import { buildReplayPosition } from "@/replays/practice/buildReplayPosition";
import type { ReplayPositionCard, ReplayPositionSeat } from "@aegis/shared/replays/practice/ReplayPosition";

const mainDeck = Array.from({ length: 12 }, (_, index) => `BT1-${String(index + 10).padStart(3, "0")}`);
const eggDeck = ["BT1-001", "BT1-002"];
const card = (cardId: string) => ({ cardId });

function replayWith({ opponentHandVisible }: { opponentHandVisible: boolean }): MatchReplay {
  const me = {
    hand: [card("BT1-010"), card("BT1-011")],
    handCount: 2,
    securityCount: 3,
    trash: [card("BT1-012")],
    delayZone: [],
    battleArea: [{ topCard: card("BT1-014"), stack: [card("BT1-013")], linked: [], isSuspended: true }],
    breeding: { topCard: card("BT1-001"), stack: [], linked: [], isSuspended: false },
  };
  const rival = {
    hand: opponentHandVisible ? [card("BT1-010")] : [],
    handCount: 1,
    securityCount: 4,
    trash: [],
    delayZone: [],
    battleArea: [],
  };
  return {
    players: ["Me", "Rival"],
    decks: [
      { deckName: "A", mainDeck, eggDeck },
      { deckName: "B", mainDeck, eggDeck },
    ],
    frames: [
      {
        atMs: 0,
        events: [],
        state: {
          players: [me, rival],
          turnSeat: 1,
          turnCount: 7,
          isFirstPlayersFirstTurn: false,
          memory: 3,
          gameOver: false,
        },
      },
    ],
  } as unknown as MatchReplay;
}

function getCardId(positionCard: ReplayPositionCard): string {
  return typeof positionCard === "string" ? positionCard : positionCard.card;
}

function allCards(seat: ReplayPositionSeat): string[] {
  const cards = [
    ...seat.hand,
    ...seat.deck,
    ...seat.eggDeck,
    ...seat.security,
    ...seat.trash,
    ...seat.delayZone,
    ...[...seat.battleArea, ...(seat.breeding ? [seat.breeding] : [])].flatMap((permanent) => [
      permanent.card,
      ...permanent.under,
      ...permanent.linked,
    ]),
  ];
  return cards.map(getCardId).sort();
}

const physicalCard = (id: string, artId = id) => ({
  instanceId: `me-${id}`,
  cardId: id,
  artId,
  ownerSeat: 0,
  faceUp: true,
});

function move(id: string, from: string, to: string, fromSeat?: number) {
  return { kind: "cardsMoved", instanceIds: [`me-${id}`], cardIds: [id], from, to, fromSeat };
}

const hiddenCard = { instanceId: "", cardId: "", artId: "", faceUp: false };
const revealCards = (...ids: string[]) => ids.map((id) => ({ kind: "cardRevealed", seat: 0, cardId: id }));

function replayWithFrames(frames: { me: object; events?: object[]; phase?: string }[]): MatchReplay {
  const empty = { hand: [], handCount: 0, securityCount: 0, trash: [], delayZone: [], battleArea: [] };
  const board = { turnSeat: 0, turnCount: 3, isFirstPlayersFirstTurn: false, memory: 1, gameOver: false };
  return {
    players: ["Me", "Rival"],
    decks: [
      {
        deckName: "A",
        mainDeck,
        eggDeck,
        mainDeckArts: ["BT1-010_P1", "BT1-011", "BT1-012-J", ...mainDeck.slice(3)],
      },
      { deckName: "B", mainDeck, eggDeck },
    ],
    frames: frames.map(({ me, events = [], phase = "Main" }) => ({
      atMs: 0,
      events,
      state: { ...board, phase, players: [{ ...empty, ...me }, empty] },
    })),
  } as unknown as MatchReplay;
}

function buildMySeat(replay: MatchReplay, index = 0): ReplayPositionSeat {
  return buildReplayPosition({ replay, index, seat: 0 })!.seats[0];
}

describe("buildReplayPosition", () => {
  it("keeps the visible board and rebuilds hidden zones from the decklist", () => {
    const position = buildReplayPosition({ replay: replayWith({ opponentHandVisible: false }), index: 0, seat: 0 })!;
    const [me, rival] = position.seats;

    expect(me.hand).toEqual(["BT1-010", "BT1-011"]);
    expect(me.battleArea).toEqual([{ card: "BT1-014", under: ["BT1-013"], linked: [], suspended: true }]);
    expect(me.breeding).toMatchObject({ card: "BT1-001" });
    expect(me.security).toHaveLength(3);
    expect(me.eggDeck).toEqual(["BT1-002"]);
    expect(allCards(me)).toEqual([...mainDeck, ...eggDeck].sort());
    expect(rival.hand).toHaveLength(1);
    expect(rival.security).toHaveLength(4);
    expect(allCards(rival)).toEqual([...mainDeck, ...eggDeck].sort());
    expect(position).toMatchObject({ turnSeat: 1, turnCount: 6, memory: 3 });
  });

  it("puts the chosen seat first and maps the turn player", () => {
    const position = buildReplayPosition({ replay: replayWith({ opponentHandVisible: true }), index: 0, seat: 1 })!;
    expect(position.seats[0].name).toBe("Rival");
    expect(position.seats[0].hand).toEqual(["BT1-010"]);
    expect(position.turnSeat).toBe(0);
  });

  it("keeps the order of the cards that the replay draws later", () => {
    const hand = [physicalCard("BT1-010")];
    const replay = replayWithFrames([
      { me: { hand, handCount: 1 } },
      { me: { hand: [...hand, physicalCard("BT1-019")], handCount: 2 }, phase: "Draw" },
      { me: { hand, handCount: 1, trash: [physicalCard("BT1-019")] }, events: [move("BT1-019", "hand", "trash")] },
      {
        me: { hand: [...hand, physicalCard("BT1-011")], handCount: 2, breeding: { topCard: physicalCard("BT1-002") } },
        events: [move("BT1-011", "deck", "hand"), move("BT1-002", "eggDeck", "breeding")],
      },
    ]);

    expect(buildMySeat(replay).deck.slice(0, 2)).toEqual(["BT1-019", "BT1-011"]);
    expect(buildMySeat(replay).eggDeck).toEqual(["BT1-002", "BT1-001"]);
    expect(buildMySeat(replay, 1).deck[0]).toBe("BT1-011");
    expect(allCards(buildMySeat(replay))).toEqual([...mainDeck, ...eggDeck].sort());
  });

  it("keeps cards revealed together in the order they were revealed", () => {
    const replay = replayWithFrames([
      { me: {}, events: revealCards("BT1-012", "BT1-013", "BT1-014") },
      {
        me: { hand: [physicalCard("BT1-014")], handCount: 1 },
        events: [
          move("BT1-014", "deck", "hand", 0),
          move("BT1-013", "deck", "deckBottom", 0),
          move("BT1-012", "deck", "deckBottom", 0),
        ],
      },
    ]);

    expect(buildMySeat(replay).deck.slice(0, 3)).toEqual(["BT1-012", "BT1-013", "BT1-014"]);
  });

  it("keeps the order of the security cards that the replay checks later", () => {
    const securityView = [hiddenCard, physicalCard("BT1-013"), hiddenCard, hiddenCard];
    const replay = replayWithFrames([
      { me: { securityCount: 4, securityView } },
      {
        me: { securityCount: 3, securityView: securityView.slice(1), trash: [physicalCard("BT1-020")] },
        events: [{ kind: "securityRevealed", seat: 0, revealedCardId: "BT1-020" }],
      },
      {
        me: { securityCount: 2, trash: [physicalCard("BT1-020"), physicalCard("BT1-012", "BT1-012-J")] },
        events: [move("BT1-012", "security", "trash", 0)],
      },
    ]);
    const me = buildMySeat(replay);

    expect(me.security).toHaveLength(4);
    expect(me.security.slice(0, 3)).toEqual([
      "BT1-020",
      { card: "BT1-013", faceUp: true },
      { card: "BT1-012", artId: "BT1-012-J" },
    ]);
    expect(allCards(me)).toEqual([...mainDeck, ...eggDeck].sort());
  });

  it("keeps the art of every visible card", () => {
    const alternate = physicalCard("BT1-010", "BT1-010_P1");
    const replay = replayWithFrames([
      { me: { hand: [alternate], handCount: 1, battleArea: [{ topCard: physicalCard("BT1-012", "BT1-012-J") }] } },
    ]);

    expect(buildMySeat(replay).hand).toEqual([{ card: "BT1-010", artId: "BT1-010_P1" }]);
    expect(buildMySeat(replay).battleArea[0]!.card).toEqual({ card: "BT1-012", artId: "BT1-012-J" });
  });

  it("keeps facedown cards under a permanent facedown", () => {
    const facedown = (instanceId: string) => ({ instanceId, cardId: "", artId: "", ownerSeat: 0, faceUp: false });
    const replay = replayWithFrames([
      { me: { battleArea: [{ topCard: physicalCard("BT1-010"), stack: [facedown("me-BT1-011"), facedown("me-?")] }] } },
      { me: { trash: [physicalCard("BT1-011")] }, events: [move("BT1-011", "digivolutionCards", "trash", 0)] },
    ]);
    const me = buildMySeat(replay);

    expect(me.battleArea[0]!.under).toEqual([
      { card: "BT1-011", faceUp: false },
      expect.objectContaining({ faceUp: false }),
    ]);
    expect(allCards(me)).toEqual([...mainDeck, ...eggDeck].sort());
  });

  it("starts after the opening setup when the replay is on its first frame", () => {
    const replay = replayWithFrames([
      { me: { securityCount: 0 }, phase: "None" },
      { me: { securityCount: 5 }, phase: "Active" },
    ]);

    expect(buildMySeat(replay).security).toHaveLength(5);
  });

  it("refuses a replay without both decklists", () => {
    const replay = replayWith({ opponentHandVisible: false });
    expect(
      buildReplayPosition({ replay: { ...replay, decks: [replay.decks![0], null] }, index: 0, seat: 0 }),
    ).toBeUndefined();
  });

  it("uses the recorded order of the deck, eggs and security, including cards the replay never shows", () => {
    const cards = ["BT1-015", "BT1-016", "BT1-017", "BT1-018", "BT1-010", "BT1-002"].map((cardId) => ({
      instanceId: `me-${cardId}`,
      cardId,
      artId: cardId === "BT1-010" ? "BT1-010_P1" : cardId,
    }));
    const recorded = {
      cards,
      changes: [
        { frame: 0, deck: [0, 1, 2], eggDeck: [5], security: [3, 4] },
        { frame: 1, deck: [2, 1] },
        { frame: 2, deck: [1, 2] },
      ],
    };
    const faceDown = { ...hiddenCard, instanceId: "me-BT1-015" };
    const me = {
      securityCount: 2,
      securityView: [{ ...physicalCard("BT1-018") }, hiddenCard],
      battleArea: [{ topCard: physicalCard("BT1-014"), stack: [faceDown], linked: [], isSuspended: false }],
    };
    const replay = {
      ...replayWithFrames([{ me }, { me }, { me }]),
      hiddenCards: [recorded, { cards: [], changes: [] }],
    } as unknown as MatchReplay;

    const seat = buildMySeat(replay, 1);
    expect(seat.deck.slice(0, 2)).toEqual(["BT1-017", "BT1-016"]);
    expect(buildMySeat(replay, 2).deck.slice(0, 2)).toEqual(["BT1-016", "BT1-017"]);
    expect(seat.eggDeck[0]).toBe("BT1-002");
    expect(seat.security).toEqual([
      { card: "BT1-018", faceUp: true },
      { card: "BT1-010", artId: "BT1-010_P1" },
    ]);
    expect(seat.battleArea[0]!.under).toEqual([{ card: "BT1-015", faceUp: false }]);
  });
});
