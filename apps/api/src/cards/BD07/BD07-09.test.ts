import { getCardDefinition } from "@aegis/shared/cards/registry";
import { describe, expect, it } from "vitest";
import { runtimeCompiledCard } from "#api/engine/effects/interpreter";
import { advance } from "#api/engine/testkit/advance";
import { drainMicrotasks, settle, setupEngine } from "#api/engine/testkit/harness";
import { observe } from "#api/engine/testkit/observe";
import "#api/cards/index";

const cardId = "BD07-09";
const lopmon = "BT7-068";
const cherubimon = "BT7-079";
const cherubimonX = "BT16-079";
const lopmonX = "BT16-067";
const vanilla = "BT1-009";

async function useOption(host: string, trash: string[], decline = false) {
  const s = setupEngine(
    {
      0: {
        battleArea: [{ card: host, as: "host" }],
        hand: [{ card: cardId, as: "option" }],
        trash,
        deck: [vanilla],
      },
    },
    decline
      ? { autoSelectCards: true, autoDeclineOptional: true }
      : { autoSelectCards: true, autoAcceptOptional: true },
  );
  s.state.memory = 6;
  await s.ready();
  expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("option").instanceId })).toEqual({ ok: true });
  await settle(
    () => s.state.players[0]!.trash.some((card) => card.cardId === cardId) && s.state.pendingDecision === undefined,
  );
  await drainMicrotasks(60);
  return s;
}

async function checkFromSecurity(zone: "hand" | "trash", card: string) {
  const s = setupEngine(
    {
      0: { battleArea: [{ card: vanilla, as: "attacker" }] },
      1: { security: [cardId], [zone]: [card] },
    },
    { autoSelectCards: true, autoAcceptOptional: true },
  );
  await s.ready();
  s.engine.applyIntent(0, {
    type: "attack",
    attackerPermanentId: s.perm("attacker").permanentId,
    target: { kind: "player" },
  });
  await settle(() => s.state.players[1]!.hand.some((held) => held.cardId === cardId));
  await drainMicrotasks(40);
  return s.state.players[1]!;
}

describe("BD07-09 Emotional Realization", () => {
  it("matches the printed card", () => {
    expect(getCardDefinition(cardId)).toMatchObject({
      nameEn: "Emotional Realization",
      colors: ["Purple"],
      kinds: ["Option"],
      playCost: 6,
      rarity: "C",
    });
    expect(runtimeCompiledCard(cardId)).toMatchObject({ coverage: "full", residual: [] });
  });

  it("digivolves [Lopmon] into [Cherubimon] in the trash for free and gives it Blocker", async () => {
    const s = await useOption(lopmon, [cherubimon]);
    const hasBlocker = () => observe(s.engine).hasKeyword(s.perm("host"), "Blocker");

    expect(s.perm("host").topCard!.cardId).toBe(cherubimon);
    expect(s.perm("host").stack.map((card) => card.cardId)).toEqual([lopmon]);
    expect(s.state.memory).toBe(0);
    expect(hasBlocker()).toBe(true);
    advance(s.engine).ledgers.continuous.sweep(s.state, "ownerTurnEnd", 0);
    expect(hasBlocker()).toBe(true);
    advance(s.engine).ledgers.continuous.sweep(s.state, "ownerTurnEnd", 1);
    expect(hasBlocker()).toBe(false);
  });

  it.each([
    ["another host", lopmonX, cherubimon, false],
    ["another destination", lopmon, cherubimonX, false],
    ["a declined digivolution", lopmon, cherubimon, true],
  ])("does not digivolve or give Blocker with %s", async (_label, host, destination, decline) => {
    const s = await useOption(host, [destination], decline);

    expect(s.perm("host").topCard!.cardId).toBe(host);
    expect(observe(s.engine).hasKeyword(s.perm("host"), "Blocker")).toBe(false);
  });

  it.each(["hand", "trash"] as const)(
    "plays [Lopmon] from the %s in security, then returns to the hand",
    async (zone) => {
      const player = await checkFromSecurity(zone, lopmon);

      expect(player.battleArea.map((permanent) => permanent.topCard!.cardId)).toEqual([lopmon]);
      expect(player.hand.map((card) => card.cardId)).toEqual([cardId]);
    },
  );

  it("returns to the hand from security even when no [Lopmon] is played", async () => {
    const player = await checkFromSecurity("trash", lopmonX);

    expect(player.battleArea).toHaveLength(0);
    expect(player.hand.map((card) => card.cardId)).toEqual([cardId]);
  });
});
