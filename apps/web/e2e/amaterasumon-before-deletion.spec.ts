import fixture from "@api-fixtures/amaterasumon-before-deletion.fixture";
import { stubCardArtwork } from "@e2e/card-artwork";
import { expect, test } from "@e2e/scenario-page";

test.use({ botOptionalScript: { sourceCardId: "EX13-074", answers: [true] } });

test("Amaterasumon finishes before Monitamon and Rie when only one card reaches the opponent's trash", async ({
  scenario,
  page,
}) => {
  await stubCardArtwork(page);
  const refs = await scenario.openFixture(fixture, "normal", "move");
  await scenario.resolveUntil((state) => state.phase === "Main" && !state.pendingDecision);
  await scenario.evolve("Amaterasumon", refs.permanentId("karakurumon"));
  await scenario.resolveUntil(
    (state) =>
      !state.pendingDecision &&
      state.players[1]!.battleArea.some(
        (perm) => perm.permanentId === refs.permanentId("rie") && perm.stack.length === 1,
      ),
    (decision) => {
      throw new Error(`Unexpected decision for ${decision.sourceCardId}: ${decision.promptText}`);
    },
  );
  const after = await scenario.snapshot();
  expect(after.memory).toBe(0);
  expect(after.players[0]!.battleArea[0]!.currentDP).toBe(12000);
  expect(after.players[1]!.battleArea.map((perm) => perm.topCard.cardId)).toEqual(["BT16-082", "EX13-074"]);
  const events = (await scenario.presentation()).events;
  const resolved = events.findIndex((event) => event.kind === "effectResolved" && event.sourceCardId === "EX12-047");
  expect(resolved).toBeGreaterThan(-1);
  for (const source of ["BT19-055", "EX13-074"]) {
    expect(
      events.findIndex((event) => event.kind === "effectTriggered" && event.sourceCardId === source),
    ).toBeGreaterThan(resolved);
  }
  await scenario.healthy();
});
