import { expect } from "vitest";
import { settle, type EngineSetup } from "#api/engine/testkit/harness";

export async function answerPick(s: EngineSetup, instanceIds: string[]): Promise<void> {
  await settle(
    () => s.state.pendingDecision !== undefined && s.decisions.at(-1)?.req.options?.purpose === "optionalTarget",
  );
  const { seat, req } = s.decisions.at(-1)!;
  expect(["selectCards", "chooseTargets"]).toContain(req.kind);
  const kind = req.kind === "chooseTargets" ? "chooseTargets" : "selectCards";
  expect(
    s.engine.applyIntent(seat, {
      type: "respondDecision",
      decisionId: req.decisionId,
      response: { kind, instanceIds },
    }),
  ).toEqual({ ok: true });
  await settle(() => s.state.pendingDecision?.decisionId !== req.decisionId);
}
