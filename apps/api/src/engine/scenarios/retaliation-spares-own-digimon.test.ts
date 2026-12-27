import { expect, it } from "vitest";
import { EffectTiming } from "@aegis/shared/schema/enums";
import { advance } from "#api/engine/testkit/advance";
import { setupEngine, settle } from "#api/engine/testkit/harness";
import "#api/cards/index";

const retaliating = { card: "BT19-059", as: "retaliating", dp: 1000 };
const winner = { card: "BT1-025", as: "winner", dp: 12000 };

it.each([
  { battle: "two Digimon of the Lilithmon player", mine: [retaliating, winner], theirs: [], winnerDeleted: false },
  { battle: "two Digimon of the opponent", mine: [], theirs: [retaliating, winner], winnerDeleted: false },
  { battle: "one Digimon of each player", mine: [retaliating], theirs: [winner], winnerDeleted: true },
])("Retaliation deletes only an opponent's Digimon: $battle", async ({ mine, theirs, winnerDeleted }) => {
  const preferred: string[] = [];
  const s = setupEngine(
    {
      0: {
        battleArea: [{ card: "EX14-059", as: "lilithmon" }, ...mine],
        trash: [{ card: "EX14-039", as: "tsukaimon" }],
        deck: ["BT1-010", "BT1-011", "BT1-012"],
      },
      1: { battleArea: theirs, security: ["BT1-009", "BT1-010", "BT1-011"] },
    },
    {
      autoSelectCards: true,
      autoAcceptOptional: true,
      autoOrderCards: true,
      autoChooseOption: true,
      preferInstanceIds: preferred,
    },
  );
  const winnerId = s.perm("winner").permanentId;
  const retaliatingId = s.perm("retaliating").permanentId;
  preferred.push(retaliatingId, winnerId);
  await s.ready();
  await advance(s.engine).fire(EffectTiming.OnPlay, s.perm("lilithmon"));
  const inPlay = () =>
    [...s.state.players].flatMap((player) => [...player.battleArea].map((entry) => entry.permanentId));
  await settle(() => s.state.pendingDecision === undefined && !inPlay().includes(retaliatingId));

  expect(inPlay()).not.toContain(retaliatingId);
  expect(inPlay().includes(winnerId)).toBe(!winnerDeleted);
  expect(
    s.events.filter((event) => event.kind === "effectTriggered" && event.effectKey === "keyword/retaliation"),
  ).toHaveLength(winnerDeleted ? 1 : 0);
});
