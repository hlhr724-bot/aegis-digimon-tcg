import { expect, it } from "vitest";
import { advance } from "#api/engine/testkit/advance";
import { setupEngine, settle } from "#api/engine/testkit/harness";
import "#api/cards/index";

async function setupBudmon(turnSeat: 0 | 1) {
  const s = setupEngine(
    {
      0: {
        battleArea: [{ card: "BT1-020", as: "host", under: ["EX14-006"] }],
        hand: [{ card: "BT1-009", as: "mine" }],
        deck: [{ card: "BT1-013", as: "drawn" }, "BT1-014"],
      },
      1: {
        hand: [
          { card: "BT1-009", as: "first" },
          { card: "BT1-009", as: "second" },
        ],
      },
    },
    { autoAcceptOptional: true, autoSelectCards: true },
  );
  s.state.turnSeat = turnSeat;
  await s.ready();
  return s;
}

it("Budmon draws 1 and trashes 1 once per turn when the opponent's hand is trashed from", async () => {
  const s = await setupBudmon(0);
  const player = s.state.players[0]!;
  await advance(s.engine).verb.trash([s.inst("first").instanceId]);
  await settle(() => player.trash.length === 1);
  expect([...player.hand, ...player.trash].map(({ instanceId }) => instanceId).sort()).toEqual(
    [s.inst("mine").instanceId, s.inst("drawn").instanceId].sort(),
  );
  expect(player.hand).toHaveLength(1);
  await advance(s.engine).verb.trash([s.inst("second").instanceId]);
  await settle(() => s.state.pendingDecision === undefined);
  expect(player.deck).toHaveLength(1);
  expect(player.trash).toHaveLength(1);
});

it("Budmon ignores its controller's own discard", async () => {
  const s = await setupBudmon(0);
  await advance(s.engine).verb.trash([s.inst("mine").instanceId]);
  await settle(() => s.state.pendingDecision === undefined);
  expect(s.state.players[0]!.deck).toHaveLength(2);
  expect(s.state.players[0]!.hand).toHaveLength(0);
});

it("Budmon does nothing during the opponent's turn", async () => {
  const s = await setupBudmon(1);
  await advance(s.engine).verb.trash([s.inst("first").instanceId]);
  await settle(() => s.state.pendingDecision === undefined);
  expect(s.state.players[0]!.deck).toHaveLength(2);
  expect(s.state.players[0]!.trash).toHaveLength(0);
});

it("Budmon reacts from the bottom of the full Greed line when Barbamon discards the opponent's hand", async () => {
  const line = ["EX14-006", "EX14-038", "EX14-045"];
  const s = setupEngine(
    {
      0: {
        battleArea: [{ card: "EX14-049", as: "host", under: line }],
        hand: [{ card: "EX14-054", as: "barbamon" }],
        deck: Array<string>(6).fill("BT1-010"),
      },
      1: { hand: ["BT1-009"], battleArea: ["BT1-009", "BT1-020"] },
    },
    { autoAcceptOptional: true, autoSelectCards: true },
  );
  s.state.memory = 5;
  await s.ready();
  expect(
    s.engine.applyIntent(0, {
      type: "digivolve",
      permanentId: s.perm("host").permanentId,
      instanceId: s.inst("barbamon").instanceId,
      useAlternateCost: true,
    }),
  ).toEqual({ ok: true });
  await settle(() => s.state.players[0]!.trash.length === 1 && s.state.players[1]!.battleArea.length === 1);
  expect(s.state.memory).toBe(2);
  expect(s.perm("host").stack.map(({ cardId }) => cardId)).toEqual([...line, "EX14-049"]);
  expect(s.state.players[1]!.hand).toHaveLength(0);
  expect(s.state.players[0]!.hand).toHaveLength(1);
  expect(s.state.players[0]!.deck).toHaveLength(4);
});
