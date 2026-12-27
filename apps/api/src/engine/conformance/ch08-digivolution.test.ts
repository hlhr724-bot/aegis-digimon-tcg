import { describe, it, expect } from "vitest";
import { EffectTiming, PendingDecision, type Permanent as PermanentType } from "@aegis/shared";
import { cite } from "./_kb.js";
import "./not-testable.js";
import {
  setupEngine as setup,
  makeInstance as instance,
  makeDigimon as digimon,
  findPermanent,
  settle,
} from "../testkit/harness.js";
import "../../cards/index.js";

const COMPREHENSIVE_0316 = "cd5fdff2d44ea8eaea84c5467a7fbf06154f0a61d5edadb14d30df2d5f5354f8";

/**
 * Comprehensive Rules chapter 8 "Digivolution" (comprehensive-0123..0135).
 *
 * comprehensive-0123 (bare chapter heading) is already seeded in `not-testable.ts` by an
 * earlier lane; not repeated here. See README.md for the citation contract.
 */

// Real fixtures from the generated card table, reused throughout this file:
//   BT1-009  Monodramon — Digimon, Red Lv.3, playCost 2, DP 3000 (a legal digivolve base)
//   AD1-001  Greymon    — Digimon, Red Lv.4, playCost 5, DP 5000, EvoCost {Red, Lv.3, cost 2}
//   AD1-010  Garurumon  — Digimon, Blue Lv.4, DP 5000 (a DNA-digivolve material)
//   BT1-069  Ogremon    — Digimon, Green Lv.4, DP 4000 (a DNA-digivolve material)
//   ST9-05   Paildramon — Digimon, Blue+Green Lv.5, DP 8000, evoCosts [{Blue,4,4},{Green,4,4}],
//            dnaDigivolveRequirement [{cost:0, materials:[{Blue,4},{Green,4}]}]
//   BT21-023 Globemon   — Digimon, Red+Yellow Lv.5 (an App Fusion material, [Globemon])
//   BT21-073 Charismon  — Digimon, Purple+Black Lv.5 (an App Fusion material, [Charismon])
//   AD1-005  Gaiamon    — Digimon, Red+White Lv.6, appFusionRequirement [{names:[Globemon,Charismon],cost:0}]

function primitivesOf(s: ReturnType<typeof setup>): {
  dnaDigivolveInto(
    materialPermanentIds: string[],
    resultInstanceId: string,
    opts?: { payCost?: boolean },
  ): Promise<PermanentType | undefined>;
  appFuseInto(sourcePermanentId: string, resultInstanceId: string): Promise<PermanentType | undefined>;
} {
  return (
    s.engine as unknown as {
      primitives: {
        dnaDigivolveInto(
          materialPermanentIds: string[],
          resultInstanceId: string,
          opts?: { payCost?: boolean },
        ): Promise<PermanentType | undefined>;
        appFuseInto(sourcePermanentId: string, resultInstanceId: string): Promise<PermanentType | undefined>;
      };
    }
  ).primitives;
}

describe("§8-1 Digivolution (comprehensive-0124)", () => {
  it("8-1-1: a hand Digimon stacks onto an existing field permanent, paying its evolve cost, as a Main-phase action", async () => {
    cite(
      "comprehensive-0124",
      "8-1-1 digivolution transforms a card on the field by stacking a Digimon card on " +
        "top of it, paying its cost, as a Main phase action",
      "c71566b9375923b2b9f0101e45a7a2bfabb2247f031b4209a44760e8532f05b6",
    );

    const s = setup();
    const p0 = s.state.players[0]!;
    const base = digimon(0, 3000, "BT1-009");
    p0.battleArea.push(base);
    const evolver = instance("AD1-001", 0, false);
    p0.hand.push(evolver);
    s.state.memory = 10;
    const memoryBefore = s.state.memory;

    const result = s.engine.applyIntent(0, {
      type: "digivolve",
      permanentId: base.permanentId,
      instanceId: evolver.instanceId,
    });
    expect(result).toEqual({ ok: true });

    await settle(() => base.topCard?.cardId === "AD1-001");
    expect(memoryBefore - s.state.memory).toBe(2); // AD1-001's EvoCost {Red, Lv.3, cost 2}
    expect(base.currentDP).toBe(5000);
  });
});

describe("§8-1-2 Digivolution Rules (comprehensive-0125)", () => {
  it("8-1-2-3/8-1-2-4: the digivolved Digimon is ONE Digimon (prior top becomes a digivolution card), carrying over suspended orientation", async () => {
    cite(
      "comprehensive-0125",
      "8-1-2-3 a digivolved Digimon is a single Digimon with its digivolution cards " +
        "included; 8-1-2-4 it carries over its orientation (suspended state) from before",
      "4cdd2dda108de613160aa4c381701f2f6da2861655f93b6dab87d5ab87c827c9",
    );

    const s = setup();
    const p0 = s.state.players[0]!;
    const base = digimon(0, 3000, "BT1-009");
    base.isSuspended = true;
    p0.battleArea.push(base);
    const evolver = instance("AD1-001", 0, false);
    p0.hand.push(evolver);
    s.state.memory = 10;

    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: base.permanentId,
        instanceId: evolver.instanceId,
      }),
    ).toEqual({ ok: true });
    await settle(() => base.topCard?.cardId === "AD1-001");

    // One Digimon: exactly one permanent on the board, and the prior top is now a digivolution
    // card in ITS stack (not a separate battle-area entry).
    expect(p0.battleArea.filter((p) => p.permanentId === base.permanentId)).toHaveLength(1);
    expect(base.stack.some((c) => c.cardId === "BT1-009")).toBe(true);
    // Orientation carried over.
    expect(base.isSuspended).toBe(true);
  });

  it("8-1-2-6: only 1 digivolution can be performed at a time — a second digivolve is rejected while one is mid-resolution", () => {
    cite(
      "comprehensive-0125",
      "8-1-2-6 1 digivolution can only be performed on 1 Digimon; you can't perform " +
        "separate digivolutions on multiple cards at the same time",
      "4cdd2dda108de613160aa4c381701f2f6da2861655f93b6dab87d5ab87c827c9",
    );

    const s = setup();
    const p0 = s.state.players[0]!;
    const base1 = digimon(0, 3000, "BT1-009");
    const base2 = digimon(0, 3000, "BT1-009");
    p0.battleArea.push(base1, base2);
    const evolver2 = instance("AD1-001", 0, false);
    p0.hand.push(evolver2);
    s.state.memory = 10;

    // Simulate the mid-resolution window an open digivolve holds (the real engine sets this
    // exact gate — validateDigivolve's decision-pending check — while WhenDigivolving resolution
    // awaits a player decision on the FIRST digivolve).
    const pd = new PendingDecision();
    pd.decisionId = "d1";
    pd.seat = 0;
    pd.kind = "optional";
    s.state.pendingDecision = pd;

    const secondAttempt = s.engine.applyIntent(0, {
      type: "digivolve",
      permanentId: base2.permanentId,
      instanceId: evolver2.instanceId,
    });
    expect(secondAttempt).toEqual({ ok: false, reason: "decision-pending" });
  });

  it("8-1-2-7: an unaffordable digivolve returns the revealed card unchanged and doesn't move memory", () => {
    cite(
      "comprehensive-0125",
      "8-1-2-7 if a card can no longer be digivolved after reveal, it's returned " +
        "unchanged; memory doesn't move when it fails on cost",
      "4cdd2dda108de613160aa4c381701f2f6da2861655f93b6dab87d5ab87c827c9",
    );

    const s = setup();
    const p0 = s.state.players[0]!;
    const base = digimon(0, 3000, "BT1-009");
    p0.battleArea.push(base);
    const evolver = instance("AD1-001", 0, false); // EvoCost 2
    p0.hand.push(evolver);
    s.state.memory = -10; // maxAffordable(0) = 0 < 2
    const memoryBefore = s.state.memory;

    const result = s.engine.applyIntent(0, {
      type: "digivolve",
      permanentId: base.permanentId,
      instanceId: evolver.instanceId,
    });
    expect(result).toEqual({ ok: false, reason: "insufficient-memory" });
    expect(s.state.memory).toBe(memoryBefore);
    expect(p0.hand.some((c) => c.instanceId === evolver.instanceId)).toBe(true);
    expect(base.topCard?.cardId).toBe("BT1-009");
  });
});

describe("§3-4-5 identity and §8-1-2-8 draw during digivolution", () => {
  it("3-4-5: the base permanent's own permanentId is preserved — digivolving is not removal from the field", async () => {
    cite(
      "comprehensive-0060",
      "3-4-5: stacking a digivolution changes the Digimon without creating a newly placed Digimon",
      "093bed0b47c2f911dafd1a38b59725fd0383107ab737ab490195dfbd30917b30",
    );

    const s = setup();
    const p0 = s.state.players[0]!;
    const base = digimon(0, 3000, "BT1-009");
    const permanentIdBefore = base.permanentId;
    p0.battleArea.push(base);
    const evolver = instance("AD1-001", 0, false);
    p0.hand.push(evolver);
    s.state.memory = 10;

    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: base.permanentId,
        instanceId: evolver.instanceId,
      }),
    ).toEqual({ ok: true });
    await settle(() => base.topCard?.cardId === "AD1-001");

    const found = findPermanent(s, 0, "AD1-001");
    expect(found.permanentId).toBe(permanentIdBefore); // SAME permanent, not a new one
  });

  it("8-1-2-8: digivolution still succeeds with an empty deck (no draw, no crash)", async () => {
    cite(
      "comprehensive-0125",
      "8-1-2-8 digivolution is possible even when a draw isn't possible; the digivolve " +
        "processes without drawing a card",
      "4cdd2dda108de613160aa4c381701f2f6da2861655f93b6dab87d5ab87c827c9",
    );

    const s = setup(); // seatPlayer stages an empty deck (see testkit/harness.ts)
    const p0 = s.state.players[0]!;
    expect(p0.deck.length).toBe(0);
    const base = digimon(0, 3000, "BT1-009");
    p0.battleArea.push(base);
    const evolver = instance("AD1-001", 0, false);
    p0.hand.push(evolver);
    s.state.memory = 10;
    const handSizeBefore = p0.hand.length; // includes the evolver itself, about to leave

    const result = s.engine.applyIntent(0, {
      type: "digivolve",
      permanentId: base.permanentId,
      instanceId: evolver.instanceId,
    });
    expect(result).toEqual({ ok: true });
    await settle(() => base.topCard?.cardId === "AD1-001");
    // The evolver left hand; nothing was drawn to replace it (empty deck) — net hand size -1.
    expect(p0.hand.length).toBe(handSizeBefore - 1);
  });
});

describe("§8-2 DNA Digivolution (comprehensive-0127)", () => {
  it("8-2-1: DNA digivolution consumes 2+ field materials into ONE new Digimon (not a same-permanent stack)", async () => {
    cite(
      "comprehensive-0127",
      "8-2-1 DNA digivolution digivolves 1 [DNA Digivolution] card into 1 NEW Digimon by " +
        "placing multiple material cards on top of it, per its DNA digivolution requirements",
      "16f155f174f8ed3b55d73d8d50c8ff030a82fd738e795b530fbcea25265711b9",
    );

    const s = setup();
    const p0 = s.state.players[0]!;
    const material1 = digimon(0, 5000, "AD1-010"); // Blue Lv.4
    const material2 = digimon(0, 4000, "BT1-069"); // Green Lv.4
    p0.battleArea.push(material1, material2);
    const result = instance("ST9-05", 0, false); // Blue+Green Lv.5, dnaDigivolveRequirement matches
    p0.hand.push(result);

    const perm = await primitivesOf(s).dnaDigivolveInto(
      [material1.permanentId, material2.permanentId],
      result.instanceId,
    );
    expect(perm).toBeDefined();
    // The two materials no longer exist as their own permanents — they merged into one new one.
    expect(p0.battleArea.some((p) => p.permanentId === material1.permanentId)).toBe(false);
    expect(p0.battleArea.some((p) => p.permanentId === material2.permanentId)).toBe(false);
    expect(p0.battleArea.filter((p) => p.topCard?.cardId === "ST9-05")).toHaveLength(1);
  });
});

describe("§8-2-2 DNA Digivolution Rules (comprehensive-0128)", () => {
  it("8-2-2-1-1: the DNA-digivolved Digimon ALWAYS enters unsuspended — a suspended material's orientation is NOT carried over", async () => {
    cite(
      "comprehensive-0128",
      "8-2-2-1-1 the card placed on top digivolves unsuspended without carrying over the " +
        "orientation from before the digivolution",
      "02b80dca372bc98ad0cc8f7d5ba591813794fc7b1bddef565b6b83b8f28daf58",
    );

    const s = setup();
    const p0 = s.state.players[0]!;
    const material1 = digimon(0, 5000, "AD1-010");
    material1.isSuspended = true; // suspended material
    const material2 = digimon(0, 4000, "BT1-069");
    p0.battleArea.push(material1, material2);
    const result = instance("ST9-05", 0, false);
    p0.hand.push(result);
    s.state.turnCount = 3;

    const perm = await primitivesOf(s).dnaDigivolveInto(
      [material1.permanentId, material2.permanentId],
      result.instanceId,
    );
    expect(perm?.isSuspended).toBe(false);
    expect(perm?.enterFieldTurnCount).not.toBe(s.state.turnCount);
  });

  it("8-2-2-1-2: a material's own linked card is trashed immediately when it becomes a digivolution card", async () => {
    cite(
      "comprehensive-0128",
      "8-2-2-1-2 cards that become digivolution cards are new cards; if a card that " +
        "would become a digivolution card has a link card, the link card is trashed first",
      "02b80dca372bc98ad0cc8f7d5ba591813794fc7b1bddef565b6b83b8f28daf58",
    );

    const s = setup();
    const p0 = s.state.players[0]!;
    const material1 = digimon(0, 5000, "AD1-010");
    const linked = instance("BT1-009", 0, true);
    material1.linked.push(linked);
    const material2 = digimon(0, 4000, "BT1-069");
    p0.battleArea.push(material1, material2);
    const result = instance("ST9-05", 0, false);
    p0.hand.push(result);

    await primitivesOf(s).dnaDigivolveInto([material1.permanentId, material2.permanentId], result.instanceId);
    expect(p0.trash.some((c) => c.instanceId === linked.instanceId)).toBe(true);
  });

  it("8-2-2-1-6: [X Per Turn] uses spent by the materials' cards, inherited ones included, are reset", async () => {
    cite(
      "comprehensive-0128",
      "8-2-2-1-6 any [X Per Turn] uses on a DNA digivolved card will be reset",
      "02b80dca372bc98ad0cc8f7d5ba591813794fc7b1bddef565b6b83b8f28daf58",
    );

    const s = setup();
    const p0 = s.state.players[0]!;
    const material1 = digimon(0, 5000, "AD1-010");
    const inheritedSource = instance("BT1-009", 0, true);
    material1.stack.push(inheritedSource);
    const material2 = digimon(0, 4000, "BT1-069");
    const bystander = digimon(0, 3000, "BT1-009");
    p0.battleArea.push(material1, material2, bystander);
    const result = instance("ST9-05", 0, false);
    p0.hand.push(result);
    const tracker = s.engine.tracker;
    const topCardId = material1.topCard!.instanceId;
    const watcherKey = `${material2.topCard!.instanceId}/printed/watcher`;
    tracker.register(topCardId, "opt");
    tracker.register(inheritedSource.instanceId, "inherited-opt");
    tracker.register(watcherKey, "subtrigger");
    tracker.register(bystander.topCard!.instanceId, "opt");

    await primitivesOf(s).dnaDigivolveInto([material1.permanentId, material2.permanentId], result.instanceId);

    expect(tracker.count(topCardId, "opt")).toBe(0);
    expect(tracker.count(inheritedSource.instanceId, "inherited-opt")).toBe(0);
    expect(tracker.count(watcherKey, "subtrigger")).toBe(0);
    expect(tracker.count(bystander.topCard!.instanceId, "opt")).toBe(1);
  });
});

describe("§8-2-2-1-7 DNA Digivolution Rules (comprehensive-0129)", () => {
  it("8-2-2-4: DNA digivolution can't be performed by the standard digivolve verb (a mismatched single base is illegal)", () => {
    cite(
      "comprehensive-0129",
      "8-2-2-4 DNA digivolution can only be performed by an effect that specifically " +
        "performs DNA digivolution — never by an effect (or verb) that performs standard digivolution",
      "2aebd5f185f85ef41b8bd673c2d6d35f3705415efd7d305df461440214eaf69d",
    );

    const s = setup();
    const p0 = s.state.players[0]!;
    // ST9-05's printed evoCosts are {Blue, Lv.4} / {Green, Lv.4} — a base satisfying NEITHER
    // (Red Lv.4, from AD1-001... use a base that matches neither color) proves the standard
    // `digivolve` verb has no path onto ST9-05 that could stand in for its DNA requirement.
    const mismatchedBase = digimon(0, 3000, "BT1-009"); // Red, Lv.3 — matches no evoCost/alt path
    p0.battleArea.push(mismatchedBase);
    const dnaCard = instance("ST9-05", 0, false);
    p0.hand.push(dnaCard);
    s.state.memory = 10;

    const result = s.engine.applyIntent(0, {
      type: "digivolve",
      permanentId: mismatchedBase.permanentId,
      instanceId: dnaCard.instanceId,
    });
    // No printed EvoCost matches (wrong color+level) and no alternate requirement applies —
    // the standard verb has NO way to reach ST9-05's DNA-only path.
    expect(result).toEqual({ ok: false, reason: "invalid-evolution" });
  });
});

describe("§8-2-3-1 DNA Digivolution Rules (comprehensive-0130)", () => {
  it("8-2-3-2: the DNA digivolution cost is paid off the shared memory gauge", async () => {
    cite(
      "comprehensive-0130",
      "8-2-3-2 the digivolution cost specified in the chosen DNA digivolution requirement is paid",
      "5d8344c8c2633799cfd830aab5fc654718b231bb5b5e95eddc0cd559d46e4d5a",
    );

    const s = setup();
    const p0 = s.state.players[0]!;
    const material1 = digimon(0, 5000, "AD1-010");
    const material2 = digimon(0, 4000, "BT1-069");
    p0.battleArea.push(material1, material2);
    const result = instance("ST9-05", 0, false);
    p0.hand.push(result);
    s.state.memory = 10;
    const memoryBefore = s.state.memory;

    const perm = await primitivesOf(s).dnaDigivolveInto(
      [material1.permanentId, material2.permanentId],
      result.instanceId,
      { payCost: true },
    );
    expect(perm).toBeDefined();
    // ST9-05's dnaDigivolveRequirement prints cost 0 (Blue Lv.4 + Green Lv.4: Cost 0).
    expect(s.state.memory).toBe(memoryBefore);
  });

  it("NOW MET: the DNA digivolution procedure should draw the player 1 card", async () => {
    const s = setup();
    const p0 = s.state.players[0]!;
    // A non-empty deck, so a real draw would be observable.
    p0.deck.push(instance("AD1-001", 0, false));
    const material1 = digimon(0, 5000, "AD1-010");
    const material2 = digimon(0, 4000, "BT1-069");
    p0.battleArea.push(material1, material2);
    const result = instance("ST9-05", 0, false);
    p0.hand.push(result);
    const handSizeBefore = p0.hand.length;

    const perm = await primitivesOf(s).dnaDigivolveInto(
      [material1.permanentId, material2.permanentId],
      result.instanceId,
    );
    expect(perm).toBeDefined();

    // DIVERGENCE: `dnaDigivolveInto` (effects/primitives.ts) never calls the draw primitive —
    // unlike the standard `digivolve` action (`applyDigivolve` step 6, `deps.draw(state, seat, 1)`).
    // Rule 8-2-3-3: "The player places the Digimon for the DNA digivolution on top of the
    // stack, draws 1 card, and the DNA digivolution process is resolved." Today: hand size drops
    // by exactly 1 (the played result card leaving hand), with NO offsetting draw.
    expect(p0.hand.length).toBe(handSizeBefore); // -1 (played) +1 (drawn) = net 0
  });
});

describe("§8-3 Burst Digivolve (comprehensive-0131..0133)", () => {
  // BT13-020 (ShineGreymon: Burst Mode) burst-digivolves onto a real "ShineGreymon" base via
  // its compiled alternate (Cost 0) digivolutionRequirement — the SAME vehicle already used by
  // `ch02-card-information.test.ts`'s comprehensive-0040 (§2-3-8) tests, which prove: (a) the
  // Cost-0 alternate path is accepted even though the printed cost (5) is unaffordable, and
  // (b) an EXISTING documented divergence — the Tamer the cost requires returning to hand
  // ([Marcus Damon]) is never actually returned. Cross-referenced here rather than duplicated;
  // this describe block covers the two procedural sub-rules comprehensive-0040 does NOT touch:
  // the burst-digivolve requirement/cost-declaration overview (8-3-1/8-3-3, comprehensive-0131/
  // 0133) and the "trash the top stacked card at end of turn" pending-processing rule
  // (8-3-2-1/2, comprehensive-0132), which no other conformance file exercises.
  function layBurstScenario() {
    // BT13-020's own [When Digivolving] offers an optional "play 1 [Marcus Damon] from hand",
    // and the burst cost has just put that Tamer back in hand. Leaving the offer unanswered
    // holds the resolution window open, which defers the OnEndTurn firing this block asserts.
    const s = setup({ autoSelectCards: true, autoDeclineOptional: true });
    const p0 = s.state.players[0]!;
    const base = digimon(0, 9000, "BT4-020"); // a real "ShineGreymon", Red Lv.6
    p0.battleArea.push(base);
    const marcus = digimon(0, 0, "BT12-092"); // a [Marcus Damon] Tamer, the alt-cost's return target
    p0.battleArea.push(marcus);
    const burstCard = instance("BT13-020", 0, false);
    p0.hand.push(burstCard);
    s.state.memory = -10; // the normal printed cost (5) is unaffordable — only Burst (Cost 0) can succeed
    return { s, p0, base, marcus, burstCard };
  }

  it("8-3-1/8-3-3-4: burst digivolve stacks the card and resolves via its OWN (non-printed) requirement", async () => {
    cite(
      "comprehensive-0131",
      "8-3-1 burst digivolve digivolves a [Burst Digivolve] card into 1 of the player's " +
        "Digimon per its burst digivolve requirements, by returning a specified Tamer",
      "6b9537bcc18dbf610f66b192871987c8d64ebd3d667f6d7c4cd508a77d952f01",
    );
    cite(
      "comprehensive-0317",
      "8-3-3-4 the player places the Digimon for the burst digivolve on top of the chosen " +
        "card, draws 1 card, and the burst digivolve process is resolved",
      "38f2c9d64a342dbc8887bff9eeaf687cdac32e9708b1e506c307fef86994a48b",
    );

    const { s, base, burstCard } = layBurstScenario();
    const result = s.engine.applyIntent(0, {
      type: "digivolve",
      permanentId: base.permanentId,
      instanceId: burstCard.instanceId,
      useAlternateCost: true,
    });
    expect(result).toEqual({ ok: true });
    await settle(() => base.topCard?.cardId === "BT13-020");
    expect(base.stack.some((c) => c.cardId === "BT4-020")).toBe(true); // the prior top is now stacked
  });

  it("8-3-2-1: trashes the Burst top card and promotes the prior top at end of turn", async () => {
    const { s, base, burstCard } = layBurstScenario();
    const priorTopId = base.topCard!.instanceId;
    const retainedSource = instance("BT1-009", 0, false);
    base.stack.push(retainedSource);
    s.state.memory = 3;
    await s.ready();
    const result = s.engine.applyIntent(0, {
      type: "digivolve",
      permanentId: base.permanentId,
      instanceId: burstCard.instanceId,
      useAlternateCost: true,
    });
    expect(result).toEqual({ ok: true });
    await settle(() => base.topCard?.cardId === "BT13-020");
    expect(s.state.memory).toBe(3);
    expect(base.stack.map((card) => card.instanceId)).toEqual(
      expect.arrayContaining([priorTopId, retainedSource.instanceId]),
    );

    // Fire the real end-of-turn window directly; the card-level public producer is covered by
    // BT13 Burst tests, while this conformance case isolates §8-3-2-1 pending processing.
    await (s.engine as unknown as { fireTiming(timing: EffectTiming): Promise<void> }).fireTiming(
      EffectTiming.OnEndTurn,
    );

    expect(s.state.players[0]!.trash.map((card) => card.instanceId)).toContain(burstCard.instanceId);
    expect(base.topCard?.instanceId).toBe(priorTopId);
    expect(base.stack.map((card) => card.instanceId)).toContain(retainedSource.instanceId);
    expect(base.stack.map((card) => card.instanceId)).not.toContain(burstCard.instanceId);
    expect(s.state.players[0]!.trash.map((card) => card.instanceId)).not.toContain(priorTopId);
    expect(s.state.players[0]!.trash.map((card) => card.instanceId)).not.toContain(retainedSource.instanceId);
  });
});

describe("§8-4 App Fusion (comprehensive-0134)", () => {
  it("8-4-1: App Fusion places a linked card's specified fusion-target on top of a battle-area Digimon", async () => {
    cite(
      "comprehensive-0134",
      "8-4-1 App Fusion digivolves 1 [App Fusion] Digimon card by placing a specified " +
        "link card from 1 specified battle-area Digimon on top of it",
      "c9dac276f5a3ab224e8f3782cbc0618394ca5ae077859faf8b5887df2985c4c6",
    );

    // App Fusion fires the fusion-target's own WhenDigivolving — AD1-005 carries one that OFFERS
    // an optional Link ("you may link 1 [Social]/[Navi]/[Tool] card from hand or this Digimon's
    // digivolution cards"). BT21-023 (Globemon), the fuser's prior top card, gets pushed onto
    // AD1-005's digivolution stack by App Fusion itself and carries the [Social] attribute — a
    // structurally legal candidate for that unrelated Link prompt. This test isolates ONLY the
    // App Fusion placement rule under test (8-4-1), so it declines that prompt manually (the
    // shared harness's `autoAcceptOptional` only supports accepting, and leaving it unanswered
    // hangs) instead of auto-accepting it and letting AD1-005's own [When Digivolving] ability
    // consume the very card App Fusion just placed.
    const s = setup({ autoAcceptOptional: false, autoSelectCards: true });
    const p0 = s.state.players[0]!;
    const fuser = digimon(0, 10000, "BT21-023"); // topCard Globemon
    const linkedCard = instance("BT21-073", 0, true); // linked Charismon
    fuser.linked.push(linkedCard);
    p0.battleArea.push(fuser);
    const gaiamon = instance("AD1-005", 0, false); // appFusionRequirement: [Globemon]&[Charismon], Cost 0
    p0.hand.push(gaiamon);

    const answeredDecisions = new Set<string>();
    let perm: PermanentType | undefined;
    let settled = false;
    void primitivesOf(s)
      .appFuseInto(fuser.permanentId, gaiamon.instanceId)
      .then((result) => {
        perm = result;
        settled = true;
      });
    // Decline every optional prompt AD1-005's own WhenDigivolving raises (Link, then Delete) as
    // it comes up — this test's fixture never gives the Delete branch a legal target either way.
    await settle(() => {
      const pending = s.state.pendingDecision;
      if (pending !== undefined && pending.kind === "selectCards" && !answeredDecisions.has(pending.decisionId)) {
        answeredDecisions.add(pending.decisionId);
        s.engine.applyIntent(0, {
          type: "respondDecision",
          decisionId: pending.decisionId,
          response: { kind: "selectCards", instanceIds: [] },
        });
      }
      return settled;
    }, 300);

    expect(perm).toBeDefined();
    expect(perm?.topCard?.cardId).toBe("AD1-005");
    expect(perm?.stack.some((c) => c.cardId === "BT21-023")).toBe(true); // prior top slid under
  });
});

describe("§8-4-2 App Fusion Rules (comprehensive-0135)", () => {
  it("8-4-2-1: the fusion-target's printed app-fusion cost is charged", async () => {
    cite(
      "comprehensive-0135",
      "8-4-2-1 App fusion allows a linked Digimon to digivolve using a combination of 2 " +
        "different specified cards, per the fusion target's printed requirement",
      "22e9fe21c59600a8e87cb4238f47e87f5628694ddf7cc313daa3037a02708511",
    );

    const s = setup({ autoAcceptOptional: true, autoSelectCards: true });
    const p0 = s.state.players[0]!;
    const fuser = digimon(0, 10000, "BT21-023");
    fuser.linked.push(instance("BT21-073", 0, true));
    p0.battleArea.push(fuser);
    const gaiamon = instance("AD1-005", 0, false);
    p0.hand.push(gaiamon);
    s.state.memory = 5;
    const memoryBefore = s.state.memory;

    await primitivesOf(s).appFuseInto(fuser.permanentId, gaiamon.instanceId);
    expect(s.state.memory).toBe(memoryBefore); // AD1-005's requirement prints Cost 0
  });

  it("8-4-3-3: the App Fusion procedure draws the player 1 card", async () => {
    const s = setup({ autoAcceptOptional: true, autoSelectCards: true });
    const p0 = s.state.players[0]!;
    p0.deck.push(instance("AD1-001", 0, false)); // non-empty deck: a real draw would be observable
    const fuser = digimon(0, 10000, "BT21-023");
    fuser.linked.push(instance("BT21-073", 0, true));
    p0.battleArea.push(fuser);
    const gaiamon = instance("AD1-005", 0, false);
    p0.hand.push(gaiamon);
    const handSizeBefore = p0.hand.length;

    const perm = await primitivesOf(s).appFuseInto(fuser.permanentId, gaiamon.instanceId);
    expect(perm).toBeDefined();

    // Rule 8-4-3-3: "...places it on top of the Digimon card to app fuse, draws 1 card,
    // and the app fusion process is resolved." The result card leaves hand and the deck card
    // enters hand, so the hand-size invariant proves that the shared App Fusion procedure draws.
    expect(p0.hand.length).toBe(handSizeBefore);
    expect(p0.hand.map((card) => card.cardId)).toEqual(["AD1-001"]);
    expect(p0.deck).toHaveLength(0);
  });
});

describe("§8-1-3 Digivolution procedure (comprehensive-0316)", () => {
  // BT12-062 Greymon — Black Lv.4 prints two digivolution requirements that one base can meet:
  //   printed EvoCost {Black, Lv.3, cost 3} and "Digivolve: 2 from Lv.3 w/[Agumon] in name"
  //   (alternate requirement index 0). ST5-03 Agumon (Black Lv.3) meets both; BT2-052
  //   Hagurumon (Black Lv.3) meets only the printed one.

  function layTwoRequirementBoard(baseCardId: string) {
    const s = setup({ autoDeclineOptional: true, autoSelectCards: true });
    const p0 = s.state.players[0]!;
    const base = digimon(0, 1000, baseCardId);
    p0.battleArea.push(base);
    const greymon = instance("BT12-062", 0, false);
    p0.hand.push(greymon);
    const drawCard = instance("BT1-010", 0, false);
    p0.deck.push(drawCard);
    s.state.memory = 10;
    return { s, p0, base, greymon, drawCard };
  }

  it.each([
    { label: "printed Black Lv.3 requirement", alternateRequirementIndex: undefined, paid: 3 },
    { label: "[Agumon]-in-name requirement", alternateRequirementIndex: 0, paid: 2 },
  ])(
    "8-1-3-1..3: choosing the $label pays that requirement's cost, stacks the card, and draws 1",
    async ({ alternateRequirementIndex, paid }) => {
      cite(
        "comprehensive-0316",
        "8-1-3-1 one requirement on the revealed card is chosen; 8-1-3-2 the cost of the CHOSEN " +
          "requirement is paid (BT12-062 on ST5-03 meets Cost 3 and Cost 2 paths); 8-1-3-3 the " +
          "card goes on top of the chosen card and the player draws 1",
        COMPREHENSIVE_0316,
      );
      const { s, p0, base, greymon, drawCard } = layTwoRequirementBoard("ST5-03");
      const priorTopId = base.topCard!.instanceId;

      expect(
        s.engine.applyIntent(0, {
          type: "digivolve",
          permanentId: base.permanentId,
          instanceId: greymon.instanceId,
          ...(alternateRequirementIndex === undefined ? {} : { alternateRequirementIndex }),
        }),
      ).toEqual({ ok: true });
      await settle(() => base.topCard?.cardId === "BT12-062" && s.state.pendingDecision === undefined);

      expect(10 - s.state.memory).toBe(paid);
      expect(base.topCard?.instanceId).toBe(greymon.instanceId);
      expect(base.stack.map((card) => card.instanceId)).toContain(priorTopId);
      expect(p0.hand.map((card) => card.instanceId)).toEqual([drawCard.instanceId]);
      expect(p0.deck).toHaveLength(0);
    },
  );

  it("8-1-3-1: the chosen field card must meet the CHOSEN requirement — no fallback to another path", async () => {
    cite(
      "comprehensive-0316",
      "8-1-3-1 the player chooses a card on the field that meets the chosen requirement; a base " +
        "meeting only the printed requirement can't be used for the [Agumon]-in-name requirement",
      COMPREHENSIVE_0316,
    );
    const { s, p0, base, greymon, drawCard } = layTwoRequirementBoard("BT2-052");

    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: base.permanentId,
        instanceId: greymon.instanceId,
        alternateRequirementIndex: 0,
      }),
    ).toEqual({ ok: false, reason: "invalid-evolution" });
    expect(s.state.memory).toBe(10);
    expect(base.topCard?.cardId).toBe("BT2-052");
    expect(p0.hand.map((card) => card.instanceId)).toEqual([greymon.instanceId]);
    expect(p0.deck.map((card) => card.instanceId)).toEqual([drawCard.instanceId]);

    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: base.permanentId,
        instanceId: greymon.instanceId,
      }),
    ).toEqual({ ok: true });
    await settle(() => base.topCard?.cardId === "BT12-062" && s.state.pendingDecision === undefined);
    expect(10 - s.state.memory).toBe(3);
  });
});
