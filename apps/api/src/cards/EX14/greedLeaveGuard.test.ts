import { expect, it } from "vitest";
import { advance } from "#api/engine/testkit/advance";
import { setupEngine, settle } from "#api/engine/testkit/harness";
import "#api/cards/index";

const guards = ["EX14-038", "EX14-045"];
const barbamonByName = "EX6-059";
const fallenAngelOnly = "BT6-076";
const greedOnly = "EX14-045";
const lustOnly = "EX14-044";
const fodder = "BT1-009";

async function setupHost(host: string, guard: string, fodderCount = 1) {
  const s = setupEngine(
    { 0: { battleArea: [{ card: host, as: "host", under: [guard] }, ...Array<string>(fodderCount).fill(fodder)] } },
    { autoSelectCards: true, autoAcceptOptional: true, autoChooseOption: true },
  );
  await s.ready();
  const hostId = s.perm("host").permanentId;
  const deleteHost = async (bySeat: 0 | 1) => {
    advance(s.engine).verb.enterEffectResolution(bySeat, ["Digimon"]);
    await advance(s.engine).verb.deletePermanent([hostId], "byEffect");
    advance(s.engine).verb.leaveEffectResolution();
    await settle(() => s.state.pendingDecision === undefined);
  };
  const field = () => s.state.players[0]!.battleArea.map((permanent) => permanent.topCard.cardId);
  return { deleteHost, field };
}

it.each(
  guards.flatMap((guard) => [
    { guard, host: barbamonByName, stays: true },
    { guard, host: fallenAngelOnly, stays: true },
    { guard, host: greedOnly, stays: true },
    { guard, host: lustOnly, stays: false },
  ]),
)("$guard under $host pays with another Digimon to stay (stays=$stays)", async ({ guard, host, stays }) => {
  const { deleteHost, field } = await setupHost(host, guard);
  await deleteHost(1);
  expect(field()).toEqual(stays ? [host] : [fodder]);
});

it.each(guards)("%s does not stop a leave caused by its controller's effect", async (guard) => {
  const { deleteHost, field } = await setupHost(fallenAngelOnly, guard);
  await deleteHost(0);
  expect(field()).toEqual([fodder]);
});

it.each(guards)("%s cannot save its host without another Digimon", async (guard) => {
  const { deleteHost, field } = await setupHost(fallenAngelOnly, guard, 0);
  await deleteHost(1);
  expect(field()).toEqual([]);
});

it.each(guards)("%s saves its host once per turn", async (guard) => {
  const { deleteHost, field } = await setupHost(fallenAngelOnly, guard, 2);
  await deleteHost(1);
  expect(field()).toEqual([fallenAngelOnly, fodder]);
  await deleteHost(1);
  expect(field()).toEqual([fodder]);
});
