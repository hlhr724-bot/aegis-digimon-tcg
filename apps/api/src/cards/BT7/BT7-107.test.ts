import { describe, it, expect } from "vitest";
import { setupEngine, settle, type BoardSpec, type EngineSetup } from "#api/engine/testkit/harness";
import "#api/cards/BT7/BT7-107";
import "#api/cards/BT2/BT2-070";
import "#api/cards/BT24/BT24-036";
import "#api/cards/BT24/BT24-057";
import "#api/cards/BT24/BT24-067";
import "#api/cards/BT24/BT24-071";

const FILLER = ["BT1-009", "BT1-010", "BT1-011", "BT1-012", "BT1-013"];

const instanceIds = (cards: Iterable<{ instanceId: string }>): string[] => Array.from(cards, (card) => card.instanceId);

describe("BT7-107 Calling From the Darkness", () => {
  it.each([1, 2])("rejects zero and returns %i eligible purple Digimon after deletion", async (count) => {
    const s = setupEngine({
      0: {
        battleArea: [{ card: "BT7-067", as: "deleted" }],
        hand: [{ card: "BT7-107", as: "calling" }],
        trash: [{ card: "BT7-068", as: "first" }, { card: "BT7-069", as: "second" }, "BT7-044", "BT2-090"],
      },
    });
    s.state.memory = 3;
    const calling = s.inst("calling").instanceId;
    const candidates = ["first", "second", "deleted"].map((alias) => s.inst(alias).instanceId);
    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: calling })).toEqual({ ok: true });
    await settle(() => s.state.pendingDecision?.kind === "selectCards");
    const request = s.decisions.at(-1)!.req;
    const respond = (ids: string[]) =>
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: request.decisionId,
        response: { kind: "selectCards", instanceIds: ids },
      });
    expect(respond([]).ok).toBe(false);
    expect(s.state.pendingDecision?.decisionId).toBe(request.decisionId);
    expect(request.options).toMatchObject({ min: 1, max: 2 });
    expect(request.options?.candidateInstanceIds?.toSorted()).toEqual(candidates.toSorted());
    const chosen = candidates.slice(0, count);
    expect(respond(chosen)).toEqual({ ok: true });
    const player = s.state.players[0]!;
    await settle(() => player.trash.some((card) => card.instanceId === calling));
    expect(instanceIds(player.hand)).toEqual(chosen);
    expect(instanceIds(player.trash)).toEqual(expect.arrayContaining(candidates.slice(count)));
    expect(player.battleArea).toHaveLength(0);
    expect(s.state.pendingDecision).toBeUndefined();
    expect(s.state.memory).toBe(2);
  });

  it("finishes after deleting a non-purple Digimon if the trash has no valid card", async () => {
    const s = setupEngine({
      0: { battleArea: ["BT2-090", "BT1-009"], hand: [{ card: "BT7-107", as: "calling" }] },
    });
    s.state.memory = 3;
    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("calling").instanceId })).toEqual({
      ok: true,
    });
    const player = s.state.players[0]!;
    await settle(() => player.trash.length === 2);
    expect(player.trash.map((card) => card.cardId)).toEqual(["BT1-009", "BT7-107"]);
    expect(player.hand).toHaveLength(0);
    expect(s.state.pendingDecision).toBeUndefined();
    expect(s.state.memory).toBe(2);
  });
});

describe("BT7-107 Calling From the Darkness — KB Q&A rulings", () => {
  type LinkParams = { board: BoardSpec; linkAlias: string; returnHost: boolean };

  async function linkThenCall({ board, linkAlias, returnHost }: LinkParams): Promise<EngineSetup> {
    const preferInstanceIds: string[] = [];
    const s = setupEngine(
      {
        ...board,
        0: {
          ...board[0],
          trash: [...(board[0]?.trash ?? []), { card: "BT7-067", as: "ghost" }, { card: "BT7-068", as: "lop" }],
        },
      },
      { autoSelectCards: true, autoAcceptOptional: true, preferInstanceIds },
    );
    preferInstanceIds.push(s.inst("ghost").instanceId, s.inst(returnHost ? "host" : "lop").instanceId);
    s.state.memory = 5;
    await s.ready();
    const callingId = s.inst("calling").instanceId;
    expect(
      s.engine.applyIntent(0, {
        type: "linkCard",
        instanceId: s.inst(linkAlias).instanceId,
        targetPermanentId: s.perm("host").permanentId,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("host").linked.some((card) => card.instanceId === s.inst(linkAlias).instanceId));
    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: callingId })).toEqual({ ok: true });
    await settle(() => s.state.players[0]!.trash.some((card) => card.instanceId === callingId));
    await settle();
    const hostZone = returnHost ? s.state.players[0]!.hand : s.state.players[0]!.trash;
    expect(instanceIds(hostZone)).toContain(s.inst("host").instanceId);
    return s;
  }

  it("can return the purple Digimon it just deleted to the hand (Q1673)", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT7-068", as: "lopmon" }],
          hand: [{ card: "BT7-107", as: "calling" }],
          trash: [{ card: "BT7-044", as: "greenBetamon" }],
        },
      },
      { autoSelectCards: true, autoAcceptOptional: true },
    );
    s.state.memory = 3;
    await s.ready();

    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("calling").instanceId })).toEqual({
      ok: true,
    });
    await settle(() => s.state.players[0]!.hand.some((card) => card.instanceId === s.inst("lopmon").instanceId));

    expect(s.state.players[0]!.battleArea).toHaveLength(0);
    expect(instanceIds(s.state.players[0]!.hand)).toEqual([s.inst("lopmon").instanceId]);
    expect(instanceIds(s.state.players[0]!.trash)).toContain(s.inst("greenBetamon").instanceId);
  });

  it.each(["tapirmon", "ghost"])(
    "only draws when Tapirmon stays in trash after returning %s (Q1674)",
    async (alias) => {
      const s = setupEngine({
        0: {
          battleArea: [{ card: "BT2-070", as: "tapirmon" }],
          hand: [{ card: "BT7-107", as: "calling" }],
          trash: [{ card: "BT7-067", as: "ghost" }],
          deck: [...FILLER],
        },
      });
      s.state.memory = 3;
      const calling = s.inst("calling").instanceId;
      expect(s.engine.applyIntent(0, { type: "playCard", instanceId: calling })).toEqual({ ok: true });
      await settle(() => s.state.pendingDecision?.kind === "selectCards");
      const returnedId = s.inst(alias).instanceId;
      expect(
        s.engine.applyIntent(0, {
          type: "respondDecision",
          decisionId: s.decisions.at(-1)!.req.decisionId,
          response: { kind: "selectCards", instanceIds: [returnedId] },
        }),
      ).toEqual({ ok: true });
      const player = s.state.players[0]!;
      await settle(() => player.trash.some((card) => card.instanceId === calling));
      await settle();
      const drawn = alias === "tapirmon" ? 0 : 1;
      expect(instanceIds(player.hand)).toContain(returnedId);
      expect(player.hand).toHaveLength(1 + drawn);
      expect(player.deck).toHaveLength(FILLER.length - drawn);
      expect(instanceIds(player.trash)).toContain(s.inst(alias === "tapirmon" ? "ghost" : "tapirmon").instanceId);
    },
  );

  it("cannot activate a linked Medicmon's [On Deletion] once its deleted host is returned to the hand (Q5615)", async () => {
    const board = (): BoardSpec => ({
      0: {
        battleArea: [{ card: "BT24-067", as: "host" }],
        hand: [
          { card: "BT24-036", as: "medicmon" },
          { card: "BT7-107", as: "calling" },
        ],
      },
      1: { battleArea: [{ card: "BT1-010", as: "target", dp: 6000 }] },
    });

    const returned = await linkThenCall({ board: board(), linkAlias: "medicmon", returnHost: true });
    expect(returned.perm("target").currentDP).toBe(6000);

    const leftInTrash = await linkThenCall({ board: board(), linkAlias: "medicmon", returnHost: false });
    expect(leftInTrash.perm("target").currentDP).toBe(1000);
  });

  it("cannot activate a linked Docmon's [On Deletion] once its deleted host is returned to the hand (Q5643)", async () => {
    const board = (): BoardSpec => ({
      0: {
        battleArea: [{ card: "BT24-067", as: "host" }],
        hand: [
          { card: "BT24-057", as: "docmon" },
          { card: "BT7-107", as: "calling" },
        ],
      },
      1: {
        battleArea: [{ card: "BT1-020", as: "target", under: [{ card: "BT1-010", as: "targetSource" }] }],
      },
    });

    const returned = await linkThenCall({ board: board(), linkAlias: "docmon", returnHost: true });
    expect(returned.perm("target").topCard.instanceId).toBe(returned.inst("target").instanceId);
    expect(instanceIds(returned.perm("target").stack)).toEqual([returned.inst("targetSource").instanceId]);

    const leftInTrash = await linkThenCall({ board: board(), linkAlias: "docmon", returnHost: false });
    expect(instanceIds(leftInTrash.state.players[1]!.trash)).toEqual([leftInTrash.inst("target").instanceId]);
    expect(leftInTrash.state.players[1]!.battleArea[0]!.topCard.instanceId).toBe(
      leftInTrash.inst("targetSource").instanceId,
    );
  });

  it("cannot activate a linked Raidramon's [On Deletion] once its deleted host is returned to the hand (Q5648)", async () => {
    const board = (): BoardSpec => ({
      0: {
        battleArea: [{ card: "BT24-067", as: "host" }],
        hand: [
          { card: "BT24-071", as: "raidramon" },
          { card: "BT7-107", as: "calling" },
        ],
        trash: [{ card: "BT21-009", as: "gatchmon" }],
      },
    });

    const returned = await linkThenCall({ board: board(), linkAlias: "raidramon", returnHost: true });
    expect(returned.state.players[0]!.battleArea).toHaveLength(0);
    expect(instanceIds(returned.state.players[0]!.trash)).toContain(returned.inst("gatchmon").instanceId);

    const leftInTrash = await linkThenCall({ board: board(), linkAlias: "raidramon", returnHost: false });
    expect(leftInTrash.state.players[0]!.battleArea).toHaveLength(1);
  });
});
