import { expect, it } from "vitest";
import { setupEngine, settle } from "#api/engine/testkit/harness";
import "#api/cards/index";

const barbamonText = "EX8-072";
const barbamonInInheritedText = "EX14-045";
const greed = "EX14-049";
const demon = "BT1-064";
const evilDragon = "BT3-081";
const sentinel = "BT1-010";

it.each([
  { reveal: [barbamonText, "BT2-067", demon], added: [barbamonText, "BT2-067"], bottom: [demon] },
  { reveal: [barbamonText, "BT6-074", demon], added: [barbamonText, "BT6-074"], bottom: [demon] },
  { reveal: [barbamonText, "BT6-076", demon], added: [barbamonText, "BT6-076"], bottom: [demon] },
  { reveal: [barbamonText, greed, demon], added: [barbamonText, greed], bottom: [demon] },
  { reveal: [barbamonInInheritedText, greed, demon], added: [barbamonInInheritedText, greed], bottom: [demon] },
  { reveal: [demon, evilDragon, "BT1-009"], added: [], bottom: [demon, evilDragon, "BT1-009"] },
])("Shamanmon reveals $reveal, adds $added, then trashes 1 card", async ({ reveal, added, bottom }) => {
  const s = setupEngine(
    { 0: { hand: [{ card: "EX14-038", as: "shamanmon" }, "BT1-013"], deck: [...reveal, sentinel] } },
    { autoSelectCards: true, autoOrderCards: true, autoAcceptOptional: true },
  );
  s.state.memory = 3;
  await s.ready();
  const player = s.state.players[0]!;
  expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("shamanmon").instanceId }).ok).toBe(true);
  await settle(() => s.state.pendingDecision === undefined && player.trash.length === 1);
  expect(s.state.memory).toBe(0);
  expect([...player.hand, ...player.trash].map(({ cardId }) => cardId).sort()).toEqual(["BT1-013", ...added].sort());
  expect(player.hand).toHaveLength(added.length);
  expect(player.deck.map(({ cardId }) => cardId)).toEqual([sentinel, ...bottom]);
});
