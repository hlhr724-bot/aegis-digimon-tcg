import { describe, it, expect } from "vitest";
import { CardColor, EffectTiming, type CardDefinition, type GameState, type Permanent, type Seat } from "@aegis/shared";
import { getEffectModule } from "../../engine/effects/registry.js";
import { advance } from "../../engine/testkit/advance.js";
import { setupEngine, settle } from "../../engine/testkit/harness.js";
import type { CardSource } from "../../engine/effects/CardSource.js";
import type { DecisionApi, EffectContext, GameAccess, Primitives } from "../../engine/effects/EffectContext.js";
import "./P-104.js";
import {
  delayDigivolvesThroughAlternateCondition,
  expectDelayCannotUseHandMainRoute,
  expectDelayDoesNotBurst,
  expectDelayIgnoresTamers,
  expectTamerBecomesDigivolutionCard,
} from "./qaRulings2.testSupport.js";

interface Recorder {
  calls: { verb: string; args: unknown[] }[];
}

function fakeDefinition(over: Partial<CardDefinition> = {}): CardDefinition {
  return {
    cardId: "P-104",
    set: "P",
    nameEn: "Mental Training",
    kinds: ["Option"] as never,
    colors: ["Blue"] as never,
    level: 3,
    playCost: 2,
    dp: 0,
    evoCosts: [{ color: CardColor.Blue, level: 3, memoryCost: 3 }],
    maxCountInDeck: 4,
    ...over,
  };
}

const SOURCE_PERMANENT_ID = "PERM#P104";

function makeSource(): CardSource {
  return {
    instanceId: "INST#P104",
    cardId: "P-104",
    ownerSeat: 0 as Seat,
    definition: fakeDefinition(),
    permanent: () =>
      ({
        permanentId: SOURCE_PERMANENT_ID,
        controllerSeat: 0 as Seat,
        topCard: { instanceId: "INST#P104", cardId: "P-104", ownerSeat: 0 as Seat },
        stack: [],
        linked: [],
        baseDP: 0,
        currentDP: 0,
        isSuspended: false,
        inBreeding: false,
        enterFieldTurnCount: 0,
      }) as unknown as Permanent,
    isOnBattleArea: () => true,
    isOwnersTurn: () => true,
    hasColor: (c) => c === "Blue",
  };
}

function makePlayers(
  handCards: { instanceId: string; cardId: string; ownerSeat: Seat }[] = [],
  battleArea: Permanent[] = [],
) {
  return [
    { seat: 0 as Seat, battleArea, security: [], hand: handCards, deck: [], trash: [] },
    { seat: 1 as Seat, battleArea: [], security: [], hand: [], deck: [], trash: [] },
  ];
}

function makeContext(opts: {
  recorder: Recorder;
  hand?: { instanceId: string; cardId: string; ownerSeat: Seat }[];
  battleArea?: Permanent[];
  definitionOverrides?: Record<string, Partial<CardDefinition>>;
  ask?: Partial<DecisionApi>;
}): EffectContext {
  const handCards = opts.hand ?? [];
  const players = makePlayers(handCards, opts.battleArea ?? []);
  const state = { memory: 0, players, turnSeat: 0 as Seat } as unknown as GameState;

  const game: GameAccess = {
    state,
    player: (seat: Seat) => players[seat] as never,
    opponentOf: (s) => (s === 0 ? 1 : 0),
    permanentById: (id) => players.flatMap((player) => player.battleArea).find((entry) => entry.permanentId === id),
    definitionOf: (card) => {
      const over = opts.definitionOverrides?.[card.cardId] ?? {};
      return fakeDefinition({ cardId: card.cardId, ...over });
    },
  };

  const record =
    (verb: string) =>
    (...args: unknown[]) => {
      opts.recorder.calls.push({ verb, args });
      return undefined as never;
    };

  const fx: Partial<Primitives> = {
    reveal: async (_seat, _n) => {
      opts.recorder.calls.push({ verb: "reveal", args: [_seat, _n] });
      return [];
    },
    returnToHand: record("returnToHand"),
    returnToDeck: record("returnToDeck"),
    playFromHand: async (...args) => {
      opts.recorder.calls.push({ verb: "playFromHand", args });
      return [];
    },
    playFromSecurity: async (...args) => {
      opts.recorder.calls.push({ verb: "playFromSecurity", args });
      return undefined;
    },
    playInstances: async (...args) => {
      opts.recorder.calls.push({ verb: "playInstances", args });
      return [];
    },
    digivolveFromInstance: async (...args) => {
      opts.recorder.calls.push({ verb: "digivolveFromInstance", args });
      return undefined;
    },
    deletePermanent: async (...args) => {
      opts.recorder.calls.push({ verb: "deletePermanent", args });
      return (args[0] as string[]).length;
    },
    trash: async (...args) => {
      opts.recorder.calls.push({ verb: "trash", args });
      return (args[0] as string[]).map((instanceId) => ({ instanceId, cardId: "", ownerSeat: 0 as Seat }) as never);
    },
    grantKeyword: record("grantKeyword"),
    grantPierce: record("grantPierce"),
    placeOptionAsPermanent: async (...args) => {
      opts.recorder.calls.push({ verb: "placeOptionAsPermanent", args });
      return undefined;
    },
  };

  const defaultAsk: DecisionApi = {
    optional: async () => true,
    chooseTargets: async (_c, o) => o.candidates.slice(0, o.max),
    selectPermanents: async (_c, o) => o.candidates.slice(0, o.max),
    selectCards: async (_c, o) => o.candidates.slice(0, o.max),
    chooseOption: async () => 0,
  };

  return {
    source: makeSource(),
    trigger: {},
    game,
    fx: fx as Primitives,
    ask: { ...defaultAsk, ...(opts.ask ?? {}) },
  };
}

describe("P-104 (Mental Training)", () => {
  const module = getEffectModule("P-104");

  it("is registered", () => {
    expect(module, "P-104 must self-register on import").toBeDefined();
  });

  it("exposes at least one effect at OnUseOption (the [Main] body fires when played)", () => {
    const source = makeSource();
    expect(module!.effectsForTiming(EffectTiming.OnUseOption, source).length).toBeGreaterThanOrEqual(1);
  });

  it("exposes at least one effect at SecuritySkill", () => {
    const source = makeSource();
    expect(module!.effectsForTiming(EffectTiming.SecuritySkill, source).length).toBeGreaterThanOrEqual(1);
  });

  it("exposes at least one effect at OnDeclaration (the <Delay> activation window)", () => {
    const source = makeSource();
    expect(module!.effectsForTiming(EffectTiming.OnDeclaration, source).length).toBeGreaterThanOrEqual(1);
  });

  it("yields no effects at wrong timings (OnPlay, OnStartTurn)", () => {
    const source = makeSource();
    expect(module!.effectsForTiming(EffectTiming.OnPlay, source)).toHaveLength(0);
    expect(module!.effectsForTiming(EffectTiming.OnStartTurn, source)).toHaveLength(0);
  });

  it("OnUseOption effect calls reveal(2) for the top-2 reveal clause", async () => {
    const source = makeSource();
    const effects = module!.effectsForTiming(EffectTiming.OnUseOption, source);
    const recorder: Recorder = { calls: [] };
    const ctx = makeContext({ recorder });
    await effects[0]!.resolve(ctx);
    const reveals = recorder.calls.filter((c) => c.verb === "reveal");
    expect(reveals.length).toBeGreaterThanOrEqual(1);
    expect(reveals[0]!.args[1]).toBe(2);
  });

  it("OnUseOption places this card into the battle area (self-play), not a Delay GainKeyword", async () => {
    const source = makeSource();
    const effects = module!.effectsForTiming(EffectTiming.OnUseOption, source);
    const recorder: Recorder = { calls: [] };
    const ctx = makeContext({ recorder });
    await effects[0]!.resolve(ctx);

    const placements = recorder.calls.filter((c) => c.verb === "placeOptionAsPermanent");
    expect(placements).toHaveLength(1);
    expect(placements[0]!.args[0]).toBe(source.instanceId);

    expect(recorder.calls.some((c) => c.verb === "grantKeyword")).toBe(false);
    expect(recorder.calls.some((c) => c.verb === "returnToHand")).toBe(false);
  });

  it("SecuritySkill places this card into the battle area, not a for-the-turn Delay GainKeyword", async () => {
    const source = makeSource();
    const effects = module!.effectsForTiming(EffectTiming.SecuritySkill, source);
    expect(effects.length).toBeGreaterThanOrEqual(1);
    const recorder: Recorder = { calls: [] };
    const ctx = makeContext({ recorder });
    await effects[0]!.resolve(ctx);

    const placements = recorder.calls.filter((c) => c.verb === "placeOptionAsPermanent");
    expect(placements).toHaveLength(1);
    expect(recorder.calls.some((c) => c.verb === "grantKeyword")).toBe(false);
  });

  it("OnUseOption RevealAdd only adds BLUE cards to hand (card text + documented behavior HasCardColor(Blue))", async () => {
    const source = makeSource();
    const effects = module!.effectsForTiming(EffectTiming.OnUseOption, source);
    expect(effects.length).toBeGreaterThanOrEqual(1);

    const recorder: Recorder = { calls: [] };

    const redCard = { instanceId: "INST#RED-OPT", cardId: "RED-OPTION", ownerSeat: 0 as Seat };
    const blueCard = { instanceId: "INST#BLUE-OPT", cardId: "BLUE-OPTION", ownerSeat: 0 as Seat };

    const offeredToSelect: string[] = [];

    const players = makePlayers();
    const state = { memory: 0, players, turnSeat: 0 as Seat } as unknown as GameState;
    const game: GameAccess = {
      state,
      player: (seat: Seat) => players[seat] as never,
      opponentOf: (s) => (s === 0 ? 1 : 0),
      permanentById: () => undefined,
      definitionOf: (card) => {
        if (card.cardId === "RED-OPTION") {
          return fakeDefinition({ cardId: "RED-OPTION", colors: ["Red"] as never });
        }
        if (card.cardId === "BLUE-OPTION") {
          return fakeDefinition({ cardId: "BLUE-OPTION", colors: ["Blue"] as never });
        }
        return fakeDefinition({ cardId: card.cardId });
      },
    };

    const fx: Partial<Primitives> = {
      reveal: async (_seat, _n) => {
        recorder.calls.push({ verb: "reveal", args: [_seat, _n] });
        return [redCard, blueCard] as never;
      },
      returnToHand: (...args) => {
        recorder.calls.push({ verb: "returnToHand", args });
        return undefined as never;
      },
      returnToDeck: (...args) => {
        recorder.calls.push({ verb: "returnToDeck", args });
        return undefined as never;
      },
      trash: (...args) => {
        recorder.calls.push({ verb: "trash", args });
        return undefined as never;
      },
      playFromHand: async (...args) => {
        recorder.calls.push({ verb: "playFromHand", args });
        return [];
      },
      grantKeyword: (...args) => {
        recorder.calls.push({ verb: "grantKeyword", args });
        return undefined as never;
      },
    };

    const ask: DecisionApi = {
      optional: async () => true,
      selectCards: async (_c, o) => {
        for (const id of o.candidates) offeredToSelect.push(id);
        return o.candidates.slice(0, o.max);
      },
      selectPermanents: async () => [],
      chooseTargets: async (_c, o) => {
        for (const id of o.candidates) offeredToSelect.push(id);
        return o.candidates.slice(0, o.max);
      },
      chooseOption: async () => 0,
    };

    const ctx: EffectContext = { source: makeSource(), trigger: {}, game, fx: fx as Primitives, ask };
    await effects[0]!.resolve(ctx);

    const addedToHand = recorder.calls.filter((c) => c.verb === "returnToHand");
    const instancesAdded = addedToHand.flatMap((c) => c.args[0] as string[]);
    expect(instancesAdded).toContain(blueCard.instanceId);
    expect(instancesAdded).not.toContain(redCard.instanceId);
  });

  function boardDigimon(): Permanent {
    return {
      permanentId: "OWN-DIGI",
      controllerSeat: 0 as Seat,
      topCard: { instanceId: "own-top", cardId: "OWN-BASE", ownerSeat: 0 as Seat },
      stack: [],
      linked: [],
      baseDP: 0,
      currentDP: 0,
      isSuspended: false,
      inBreeding: false,
    } as unknown as Permanent;
  }
  function digivolveClause() {
    const effects = module!.effectsForTiming(EffectTiming.OnDeclaration, makeSource());
    const effect = effects.find((e) => /digivolve/i.test(e.description));
    expect(effect, "the <Delay> digivolve clause must be present at OnDeclaration").toBeDefined();
    return effect!;
  }

  it("OnDeclaration <Delay> trashes the source option permanent itself as the activation cost (rules §16-17-1)", async () => {
    const recorder: Recorder = { calls: [] };
    const blueDigimon = { instanceId: "INST#BLUE-COST", cardId: "BLUE-DIGIMON-COST", ownerSeat: 0 as Seat };

    const ctx = makeContext({
      recorder,
      hand: [blueDigimon],
      battleArea: [boardDigimon()],
      definitionOverrides: {
        "OWN-BASE": { kinds: ["Digimon"] as never, colors: ["Blue"] as never },
        "BLUE-DIGIMON-COST": { kinds: ["Digimon"] as never, colors: ["Blue"] as never },
      },
    });

    await digivolveClause().resolve(ctx);

    // CR 4-16-3: trashing is not deletion, so the cost never routes through deletePermanent.
    expect(recorder.calls.some((c) => c.verb === "deletePermanent")).toBe(false);
    const trashes = recorder.calls.filter((c) => c.verb === "trash");
    expect(trashes).toHaveLength(1);
    expect(trashes[0]!.args[0]).toEqual([makeSource().instanceId]);
  });

  it("OnDeclaration <Delay> only digivolves into a BLUE Digimon in hand (Q4192 / documented behavior HasCardColor(Blue))", async () => {
    const recorder: Recorder = { calls: [] };
    const blueDigimon = { instanceId: "INST#BLUE-D", cardId: "BLUE-DIGIMON", ownerSeat: 0 as Seat };
    const redDigimon = { instanceId: "INST#RED-D", cardId: "RED-DIGIMON", ownerSeat: 0 as Seat };

    const ctx = makeContext({
      recorder,
      hand: [blueDigimon, redDigimon],
      battleArea: [boardDigimon()],
      definitionOverrides: {
        "OWN-BASE": { kinds: ["Digimon"] as never, colors: ["Blue"] as never },
        "BLUE-DIGIMON": { kinds: ["Digimon"] as never, colors: ["Blue"] as never },
        "RED-DIGIMON": { kinds: ["Digimon"] as never, colors: ["Red"] as never },
      },
    });

    await digivolveClause().resolve(ctx);

    const digivolves = recorder.calls.filter((c) => c.verb === "digivolveFromInstance");
    expect(digivolves).toHaveLength(1);
    expect(digivolves[0]!.args[1]).toBe(blueDigimon.instanceId);
    expect(digivolves[0]!.args[1]).not.toBe(redDigimon.instanceId);
  });

  it("OnDeclaration <Delay> reduces the digivolution cost by 2 (documented behavior reduceCostTuple reduceCost:2)", async () => {
    const recorder: Recorder = { calls: [] };
    const blueDigimon = { instanceId: "INST#BLUE-D2", cardId: "BLUE-DIGIMON-2", ownerSeat: 0 as Seat };

    const ctx = makeContext({
      recorder,
      hand: [blueDigimon],
      battleArea: [boardDigimon()],
      definitionOverrides: {
        "OWN-BASE": { kinds: ["Digimon"] as never, colors: ["Blue"] as never },
        "BLUE-DIGIMON-2": { kinds: ["Digimon"] as never, colors: ["Blue"] as never },
      },
    });

    await digivolveClause().resolve(ctx);

    const digivolves = recorder.calls.filter((c) => c.verb === "digivolveFromInstance");
    expect(digivolves.length).toBeGreaterThanOrEqual(1);
    const opts = digivolves[0]!.args[2] as Record<string, unknown> | undefined;
    expect(opts?.costDelta).toBe(-2);
  });

  it("OnDeclaration <Delay> does NOT digivolve when the player declines (Q4195: choosing not to is allowed)", async () => {
    const recorder: Recorder = { calls: [] };
    const blueDigimon = { instanceId: "INST#BLUE-D3", cardId: "BLUE-DIGIMON-3", ownerSeat: 0 as Seat };

    const ctx = makeContext({
      recorder,
      hand: [blueDigimon],
      battleArea: [boardDigimon()],
      definitionOverrides: {
        "OWN-BASE": { kinds: ["Digimon"] as never, colors: ["Blue"] as never },
        "BLUE-DIGIMON-3": { kinds: ["Digimon"] as never, colors: ["Blue"] as never },
      },
      ask: {
        optional: async () => false,
        selectCards: async () => [],
        chooseTargets: async (_c, o) => o.candidates.slice(0, 1),
      },
    });

    await digivolveClause().resolve(ctx);

    const digivolves = recorder.calls.filter((c) => c.verb === "digivolveFromInstance");
    expect(digivolves).toHaveLength(0);
  });

  it("places itself in the battle area when revealed as Security", async () => {
    const s = setupEngine({ 0: { security: [{ card: "P-104", as: "training" }] } });
    await s.ready();
    await advance(s.engine).fireForInstance(EffectTiming.SecuritySkill, s.inst("training"));
    await settle();
    expect(s.state.players[0]!.battleArea.some((p) => p.topCard?.instanceId === s.inst("training").instanceId)).toBe(
      true,
    );
  });
  it("reveals and adds its color card before placing itself in the battle area", async () => {
    const s = setupEngine(
      {
        0: {
          hand: [{ card: "P-104", as: "source" }],
          battleArea: [{ card: "BT1-037", as: "color" }],
          deck: [{ card: "BT1-037", as: "match" }, "BT1-009"],
        },
      },
      { autoSelectCards: true },
    );
    s.state.memory = 20;
    await s.ready();
    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("source").instanceId })).toEqual({
      ok: true,
    });
    await settle(() => s.state.players[0]!.hand.some((card) => card.instanceId === s.inst("match").instanceId));
    expect(s.state.players[0]!.hand.some((card) => card.instanceId === s.inst("match").instanceId)).toBe(true);
    expect(
      s.state.players[0]!.battleArea.some((permanent) => permanent.topCard.instanceId === s.inst("source").instanceId),
    ).toBe(true);
  });
  it("still pays its Delay with no Digimon to digivolve (CR 15-7-5, 16-17-1)", async () => {
    const s = setupEngine(
      { 0: { battleArea: [{ card: "P-104", as: "delay" }] } },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.memory = 10;
    s.state.turnCount = 1;
    await s.ready();
    const ability = JSON.parse(s.perm("delay").activatableEffectsJson || "[]") as { effectKey: string }[];
    expect(ability).toHaveLength(1);
    expect(
      s.engine.applyIntent(0, {
        type: "activateEffect",
        sourceInstanceId: s.inst("delay").instanceId,
        effectKey: ability[0]!.effectKey,
      }),
    ).toEqual({ ok: true });
    await settle();
    expect(s.state.players[0]!.battleArea).toHaveLength(0);
    expect(s.state.players[0]!.trash.map((card) => card.cardId)).toContain("P-104");
  });
  it("uses Delay on a later turn to digivolve into the printed color", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "P-104", as: "delay" },
            { card: "BT1-027", as: "host" },
          ],
          hand: [{ card: "BT1-033", as: "target" }],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.memory = 10;
    s.state.turnCount = 1;
    await s.ready();
    const ability = JSON.parse(s.perm("delay").activatableEffectsJson) as { effectKey: string }[];
    expect(ability).toHaveLength(1);
    expect(
      s.engine.applyIntent(0, {
        type: "activateEffect",
        sourceInstanceId: s.inst("delay").instanceId,
        effectKey: ability[0]!.effectKey,
      }),
    ).toEqual({ ok: true });
    await settle();
    expect(s.perm("host").topCard.cardId).toBe("BT1-033");
  });
});

describe("P-104 Mental Training — KB Q&A rulings", () => {
  it("puts a Tamer that Lobomon digivolves onto into its digivolution cards, trashed with it (Q2758)", async () => {
    await expectTamerBecomesDigivolutionCard("BT1-087", "BT17-022");
  });

  it("puts a Tamer that KendoGarurumon digivolves onto into its digivolution cards, trashed with it (Q2767)", async () => {
    await expectTamerBecomesDigivolutionCard("BT1-087", "BT17-023");
  });

  it("digivolves Gabumon into LM-022 through its 2-or-fewer-security condition (Q4023)", async () => {
    await delayDigivolvesThroughAlternateCondition(
      "P-104",
      { battleArea: [{ card: "BT1-029", as: "host" }], hand: [{ card: "LM-022", as: "target" }], security: 2 },
      {},
      1,
      "LM-022",
    );
  });

  it("does not burst digivolve into a card in hand (Q4193)", async () => {
    await expectDelayDoesNotBurst("P-104", { host: "BT13-031", tamer: "BT13-097", target: "BT13-033" }, 5);
  });

  it("does not digivolve a Tamer into a 'Tamer digivolves as a Digimon' card (Q4194)", async () => {
    await expectDelayIgnoresTamers("P-104", "BT1-086", "BT4-025");
  });

  it("cannot run BT22-024 MarineBullmon's {Hand} [Main] route at the same time (Q4877)", async () => {
    await expectDelayCannotUseHandMainRoute("P-104", {
      host: "BT22-018",
      tamer: "BT22-086",
      material: "BT22-021",
      target: "BT22-024",
    });
  });

  it("lets ST8-04 Veemon use its UlforceVeedramon route while the opponent has a level 6 (Q697)", async () => {
    await delayDigivolvesThroughAlternateCondition(
      "P-104",
      { battleArea: [{ card: "ST8-04", as: "host" }], hand: [{ card: "BT11-032", as: "target" }] },
      { battleArea: ["BT1-025"] },
      2,
      "BT11-032",
    );
  });
});
