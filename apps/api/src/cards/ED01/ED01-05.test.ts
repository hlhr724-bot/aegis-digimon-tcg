import { getCardDefinition } from "@aegis/shared/cards/registry";
import { describe, expect, it } from "vitest";
import { runtimeCompiledCard } from "#api/engine/effects/interpreter";
import { advance } from "#api/engine/testkit/advance";
import { drainMicrotasks, settle, setupEngine } from "#api/engine/testkit/harness";
import { observe } from "#api/engine/testkit/observe";
import "#api/cards/index";

const cardId = "ED01-05";
const vanilla = "BT1-009";
const otherBlocker = "BT4-073";

async function playJazamon() {
  const s = setupEngine(
    { 0: { battleArea: [{ card: vanilla, as: "vanilla" }], hand: [{ card: cardId, as: "played" }] } },
    { autoSelectCards: true, autoAcceptOptional: true },
  );
  s.state.memory = 5;
  await s.ready();
  const { instanceId } = s.inst("played");
  expect(s.engine.applyIntent(0, { type: "playCard", instanceId })).toEqual({ ok: true });
  await settle(() => s.state.players[0]!.battleArea.length === 2);
  await drainMicrotasks(40);
  const jazamon = s.state.players[0]!.battleArea.find((permanent) => permanent.topCard.instanceId === instanceId)!;
  return { s, jazamon };
}

describe("ED01-05 Jazamon", () => {
  it("matches the printed card", () => {
    expect(getCardDefinition(cardId)).toMatchObject({
      set: "ED01",
      nameEn: "Jazamon",
      colors: ["Black"],
      kinds: ["Digimon"],
      level: 3,
      playCost: 4,
      dp: 2000,
      evoCosts: [{ color: "Black", level: 2, memoryCost: 0 }],
      types: ["Bird Dragon"],
    });
    expect(runtimeCompiledCard(cardId)).toMatchObject({ coverage: "full", residual: [] });
  });

  it("has Blocker", async () => {
    const s = setupEngine({ 0: { battleArea: [{ card: cardId, as: "jazamon" }] } });
    await s.ready();
    expect(observe(s.engine).hasKeyword(s.perm("jazamon"), "Blocker")).toBe(true);
  });

  it.each(["returnToHand", "returnToDeck"] as const)(
    "stops the opponent's %s on a Blocker Digimon but not its owner's",
    async (returnVerb) => {
      const { s, jazamon } = await playJazamon();
      const isOnField = () => s.state.players[0]!.battleArea.some((permanent) => permanent === jazamon);

      advance(s.engine).verb.enterEffectResolution(1, ["Option"], "opponent-effect");
      await advance(s.engine).verb[returnVerb]([jazamon.topCard.instanceId]);
      advance(s.engine).verb.leaveEffectResolution();
      expect(isOnField()).toBe(true);

      await advance(s.engine).verb[returnVerb]([jazamon.topCard.instanceId]);
      expect(isOnField()).toBe(false);
    },
  );

  it.each([
    ["played", "otherBlocker"],
    ["otherBlocker", "played"],
  ])("protects only the chosen Blocker Digimon: %s", async (chosen, notChosen) => {
    const preferInstanceIds: string[] = [];
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: vanilla, as: "vanilla" },
            { card: otherBlocker, as: "otherBlocker" },
          ],
          hand: [{ card: cardId, as: "played" }],
        },
      },
      { autoSelectCards: true, autoAcceptOptional: true, preferInstanceIds },
    );
    preferInstanceIds.push(s.inst(chosen).instanceId);
    s.state.memory = 5;
    await s.ready();
    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("played").instanceId })).toEqual({
      ok: true,
    });
    await settle(() => s.state.players[0]!.battleArea.length === 3);
    await drainMicrotasks(40);
    const isProtected = (alias: string) =>
      observe(s.engine).isRestricted(
        s.state.players[0]!.battleArea.find(({ topCard }) => topCard.instanceId === s.inst(alias).instanceId)!,
        "beReturned",
      );
    expect(isProtected(chosen)).toBe(true);
    expect(isProtected(notChosen)).toBe(false);
    expect(isProtected("vanilla")).toBe(false);
  });

  it("protects only a Digimon with Blocker, until the opponent's turn ends", async () => {
    const { s, jazamon } = await playJazamon();
    expect(observe(s.engine).isRestricted(s.perm("vanilla"), "beReturned")).toBe(false);

    advance(s.engine).ledgers.continuous.sweep(s.state, "eachTurnEnd", 0);
    expect(observe(s.engine).isRestricted(jazamon, "beReturned")).toBe(true);
    advance(s.engine).ledgers.continuous.sweep(s.state, "eachTurnEnd", 1);
    expect(observe(s.engine).isRestricted(jazamon, "beReturned")).toBe(false);
  });
});
