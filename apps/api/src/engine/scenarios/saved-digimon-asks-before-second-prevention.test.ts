import { describe, expect, it } from "vitest";
import type { DecisionResponse } from "@aegis/shared";
import { settle, setupEngine } from "#api/engine/testkit/harness";
import "#api/cards/index";

type Session = ReturnType<typeof setupEngine>;

function readPrompt(s: Session) {
  const pending = s.state.pendingDecision;
  return {
    seat: pending?.seat,
    kind: pending?.kind,
    ...(JSON.parse(pending?.payloadJson ?? "{}") as { candidateInstanceIds?: string[]; triggerKeys?: string[] }),
  };
}

async function respond(s: Session, response: DecisionResponse) {
  const pending = s.state.pendingDecision!;
  expect(
    s.engine.applyIntent(pending.seat, { type: "respondDecision", decisionId: pending.decisionId, response }),
  ).toEqual({ ok: true });
  await settle(() => s.state.pendingDecision?.decisionId !== pending.decisionId);
}

async function saveBarbamonWithBothPreventionsAccepted(): Promise<Session> {
  const s = setupEngine(
    {
      0: { hand: [{ card: "EX5-063", as: "leviamon" }] },
      1: {
        battleArea: [
          { card: "EX14-054", as: "barbamon", under: ["EX14-045", "EX14-038"] },
          { card: "BT1-020", as: "firstAlly" },
          { card: "BT1-009", as: "secondAlly" },
        ],
      },
    },
    { autoOrderTriggers: false, autoSelectCards: false },
  );
  s.state.memory = 10;
  await s.ready();
  expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("leviamon").instanceId })).toEqual({
    ok: true,
  });
  await settle(() => s.state.pendingDecision?.kind === "orderTriggers");
  expect(readPrompt(s).triggerKeys).toHaveLength(2);
  await respond(s, {
    kind: "orderTriggers",
    order: [],
    orderIndexes: [0, 1],
    optionalAnswersByIndex: [true, true],
  });
  expect(readPrompt(s)).toMatchObject({ seat: 1, kind: "chooseTargets" });
  await respond(s, { kind: "chooseTargets", instanceIds: [s.perm("firstAlly").permanentId] });
  return s;
}

function readField(s: Session): (string | undefined)[] {
  return s.state.players[1]!.battleArea.map((permanent) => permanent.topCard?.cardId);
}

async function finishLeviamonEffects(s: Session) {
  while (s.state.pendingDecision?.kind === "orderTriggers") {
    await respond(s, { kind: "orderTriggers", order: [], orderIndexes: [0] });
  }
  await settle(() => s.state.pendingDecision === undefined);
}

describe("Two accepted preventions for one removal", () => {
  it("asks again before paying the second one and leaves it for the next removal", async () => {
    const s = await saveBarbamonWithBothPreventionsAccepted();

    expect(readPrompt(s)).toMatchObject({ seat: 1, kind: "optional" });
    expect(readField(s)).toEqual(["EX14-054", "BT1-009"]);
    await respond(s, { kind: "optional", accept: false });
    await finishLeviamonEffects(s);

    expect(readField(s)).toEqual(["EX14-054"]);
  });

  it("still pays the second one when its player confirms it", async () => {
    const s = await saveBarbamonWithBothPreventionsAccepted();

    await respond(s, { kind: "optional", accept: true });
    await finishLeviamonEffects(s);

    expect(readField(s)).toEqual([]);
  });
});
