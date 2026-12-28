import { describe, expect, it } from "vitest";
import { EffectTiming } from "@aegis/shared/schema/enums";
import type { PermanentSpec } from "#api/engine/scenario/types";
import { advance } from "#api/engine/testkit/advance";
import { setupEngine, settle } from "#api/engine/testkit/harness";
import "#api/cards/index";

type Battle = { mine: PermanentSpec[]; theirs: PermanentSpec[] };

const loser: PermanentSpec = { card: "BT1-009", as: "loser", dp: 1000 };

function winnerOver(card?: string): PermanentSpec {
  return { card: "BT1-077", as: "winner", dp: 12000, under: card === undefined ? [] : [card] };
}

async function timesTriggered(watcher: string, { mine, theirs }: Battle): Promise<number> {
  const preferred: string[] = [];
  const s = setupEngine(
    {
      0: {
        battleArea: [{ card: "EX14-059", as: "lilithmon" }, ...mine],
        trash: ["EX14-039"],
        deck: ["BT1-010", "BT1-011", "BT1-012", "BT1-013"],
      },
      1: { battleArea: theirs, security: ["BT1-009", "BT1-010", "BT1-011", "BT1-012"] },
    },
    {
      autoSelectCards: true,
      autoAcceptOptional: true,
      autoOrderCards: true,
      autoChooseOption: true,
      preferInstanceIds: preferred,
    },
  );
  const loserId = s.perm("loser").permanentId;
  preferred.push(loserId, s.perm("winner").permanentId);
  await s.ready();
  await advance(s.engine).fire(EffectTiming.OnPlay, s.perm("lilithmon"));
  const inPlay = () =>
    [...s.state.players].flatMap((player) => [...player.battleArea].map((entry) => entry.permanentId));
  await settle(() => s.state.pendingDecision === undefined && !inPlay().includes(loserId));

  expect(inPlay()).not.toContain(loserId);
  expect(inPlay()).toContain(s.perm("winner").permanentId);
  return s.events.filter((event) => event.kind === "effectTriggered" && event.sourceCardId === watcher).length;
}

describe("effects that need an opponent's Digimon deleted in battle", () => {
  it.each([
    { watcher: "BT1-077", wording: "deletes and survives" },
    { watcher: "BT15-043", wording: "deletes, once per turn" },
    { watcher: "EX8-043", wording: "deletes, trashing security" },
    { watcher: "BT12-053", wording: "if this Digimon deletes" },
    { watcher: "BT20-029", wording: "deletes, as a separate sentence" },
  ])("$watcher under the winner ignores a deleted ally ($wording)", async ({ watcher }) => {
    expect(await timesTriggered(watcher, { mine: [winnerOver(watcher), loser], theirs: [] })).toBe(0);
    expect(await timesTriggered(watcher, { mine: [winnerOver(watcher)], theirs: [loser] })).toBe(1);
  });

  it("a Tamer that watches its player's Digimon ignores a deleted ally", async () => {
    const tamer: PermanentSpec = { card: "BT9-088", as: "tamer" };
    expect(await timesTriggered("BT9-088", { mine: [tamer, winnerOver(), loser], theirs: [] })).toBe(0);
    expect(await timesTriggered("BT9-088", { mine: [tamer, winnerOver()], theirs: [loser] })).toBe(1);
  });

  it("P-113 reacts to any opponent's Digimon deleted in battle, even by its own ally", async () => {
    const watcher: PermanentSpec = { card: "P-113", as: "watcher" };
    expect(await timesTriggered("P-113", { mine: [watcher], theirs: [winnerOver(), loser] })).toBe(1);
    expect(await timesTriggered("P-113", { mine: [watcher, winnerOver()], theirs: [loser] })).toBe(1);
    expect(await timesTriggered("P-113", { mine: [watcher, winnerOver(), loser], theirs: [] })).toBe(0);
  });
});
