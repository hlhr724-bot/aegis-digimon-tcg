import { getCardDefinition } from "@aegis/shared/cards/registry";
import { describe, expect, it } from "vitest";
import { runtimeCompiledCard } from "#api/engine/effects/interpreter";
import { drainMicrotasks, settle, setupEngine } from "#api/engine/testkit/harness";
import "#api/cards/index";

const cardId = "BD07-10";
const herissmon = "BD07-02";
const filmon = "BD07-03";
const stefilmon = "BD07-04";
const rasenmon = "BD07-05";
const furyMode = "BT8-081";
const vanilla = "BT1-009";
const yellowLevel3 = "ST3-02";

type UseParams = {
  security?: number;
  host?: string;
  trash?: string[];
  destination?: string;
  decline?: boolean;
  declinePrompts?: string[];
};

async function useOption({
  security = 0,
  host = herissmon,
  trash = [filmon, stefilmon],
  destination = rasenmon,
  decline = false,
  declinePrompts = [],
}: UseParams) {
  const s = setupEngine(
    {
      0: {
        battleArea: [{ card: host, as: "host" }],
        hand: [
          { card: cardId, as: "option" },
          { card: destination, as: "destination" },
        ],
        trash,
        security: Array.from({ length: security }, () => vanilla),
        deck: [vanilla],
      },
    },
    decline
      ? { autoSelectCards: true, autoDeclineOptional: true }
      : { autoSelectCards: true, autoAcceptOptional: true, declinePrompts },
  );
  s.state.memory = 10;
  await s.ready();
  expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("option").instanceId })).toEqual({ ok: true });
  await settle(
    () => s.state.players[0]!.trash.some((card) => card.cardId === cardId) && s.state.pendingDecision === undefined,
  );
  await drainMicrotasks(60);
  return s;
}

describe("BD07-10 Interval Reincarnation", () => {
  it("matches the printed card", () => {
    expect(getCardDefinition(cardId)).toMatchObject({
      nameEn: "Interval Reincarnation",
      colors: ["Yellow"],
      kinds: ["Option"],
      playCost: 5,
      rarity: "R",
    });
    expect(runtimeCompiledCard(cardId)).toMatchObject({ coverage: "full", residual: [] });
  });

  it.each([0, 1, 4, 7])("costs %i with that many security cards", async (security) => {
    const s = await useOption({ security, trash: [] });

    expect(s.state.memory).toBe(10 - security);
  });

  it.each([rasenmon, furyMode])("places both cards and digivolves [Herissmon] into %s for its cost", async (card) => {
    const s = await useOption({ destination: card });

    expect(s.perm("host").topCard!.cardId).toBe(card);
    expect(s.perm("host").stack).toHaveLength(3);
    expect(s.perm("host").stack.at(-1)!.cardId).toBe(herissmon);
    expect(
      s
        .perm("host")
        .stack.slice(0, 2)
        .map((source) => source.cardId)
        .sort(),
    ).toEqual([filmon, stefilmon]);
    expect(s.state.memory).toBe(7);
  });

  it.each<[string, UseParams]>([
    ["[Stefilmon] is missing from the trash", { trash: [filmon] }],
    ["[Filmon] is missing from the trash", { trash: [stefilmon] }],
    ["the host is not [Herissmon]", { host: yellowLevel3 }],
    ["you decline", { decline: true }],
  ])("places nothing and does not digivolve when %s", async (_label, params) => {
    const s = await useOption(params);

    expect(s.perm("host").stack).toHaveLength(0);
    expect(s.state.players[0]!.hand.map((card) => card.cardId)).toEqual([rasenmon]);
    expect(s.state.memory).toBe(10);
  });

  it.each(["first", "second"])("digivolves the %s [Herissmon] when it received the cards", async (chosen) => {
    const preferInstanceIds: string[] = [];
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: herissmon, as: "first" },
            { card: herissmon, as: "second" },
          ],
          hand: [{ card: cardId, as: "option" }, rasenmon],
          trash: [filmon, stefilmon],
          deck: [vanilla],
        },
      },
      { autoSelectCards: true, autoAcceptOptional: true, preferInstanceIds },
    );
    preferInstanceIds.push(s.perm(chosen).topCard!.instanceId);
    const other = chosen === "first" ? "second" : "first";
    s.state.memory = 10;
    await s.ready();
    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("option").instanceId })).toEqual({
      ok: true,
    });
    await settle(
      () => s.state.players[0]!.trash.some((card) => card.cardId === cardId) && s.state.pendingDecision === undefined,
    );
    await drainMicrotasks(60);

    expect(s.perm(chosen).topCard!.cardId).toBe(rasenmon);
    expect(s.perm(chosen).stack).toHaveLength(3);
    expect(s.perm(other).topCard!.cardId).toBe(herissmon);
    expect(s.perm(other).stack).toHaveLength(0);
    expect(s.decisions.filter(({ req }) => req.kind === "chooseTargets")).toHaveLength(1);
  });

  it("keeps the placed cards and pays no digivolution cost when you decline the digivolution", async () => {
    const s = await useOption({ declinePrompts: ["Interval Reincarnation"] });

    expect(s.perm("host").topCard!.cardId).toBe(herissmon);
    expect(s.perm("host").stack.map((card) => card.cardId)).toEqual([filmon, stefilmon]);
    expect(s.state.players[0]!.hand.map((card) => card.cardId)).toEqual([rasenmon]);
    expect(s.state.memory).toBe(10);
  });

  it("does not digivolve into another yellow level 6 Digimon", async () => {
    const s = await useOption({ destination: "ST3-10" });

    expect(s.perm("host").topCard!.cardId).toBe(herissmon);
  });

  it.each(["hand", "trash"] as const)(
    "plays [Herissmon] from the %s in security, then returns to the hand",
    async (zone) => {
      const s = setupEngine(
        {
          0: { battleArea: [{ card: vanilla, as: "attacker" }] },
          1: { security: [cardId], [zone]: [herissmon], deck: [vanilla] },
        },
        { autoSelectCards: true, autoAcceptOptional: true },
      );
      await s.ready();
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("attacker").permanentId,
        target: { kind: "player" },
      });
      const player = s.state.players[1]!;
      await settle(() => player.hand.some((card) => card.cardId === cardId));
      await drainMicrotasks(40);

      expect(player.battleArea.map((permanent) => permanent.topCard!.cardId)).toEqual([herissmon]);
      expect(player.hand.map((card) => card.cardId)).toEqual([cardId]);
    },
  );
});
