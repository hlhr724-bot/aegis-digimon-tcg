import assert from "node:assert/strict";
import { test } from "node:test";

import { buildScriptFiles, findStaleFiles } from "./custom-card-script-grammar.mjs";

const draw = (amount) => ({ kind: "Draw", controller: "mine", amount });

test("the checked-in custom card script files match the official effects", async () => {
  assert.deepEqual(
    await findStaleFiles(buildScriptFiles().files),
    [],
    "Run: node tools/custom-card-script-grammar.mjs",
  );
});

test("a changed official effect makes the checked-in files stale", async () => {
  const { files } = buildScriptFiles({
    effects: { "X-1": { effects: [{ trigger: "OnPlay", actions: [draw(1)] }] } },
  });
  assert.deepEqual(await findStaleFiles(files), ["officialScriptGrammarText", "customScriptActionExamplesText"]);
});

test("keeps the shape of each kind and caps its numbers", () => {
  const { files } = buildScriptFiles({
    effects: {
      "X-1": { effects: [{ trigger: "OnPlay", actions: [draw(1), draw(4)] }] },
      "X-2": { effects: [{ trigger: "Main", actions: [draw(2)], optional: true }] },
    },
  });
  const { Action, CardEffect } = files.officialScriptGrammarText.families;
  assert.deepEqual(Action.variants.Draw, {
    keys: {
      amount: { number: { min: 1, max: 6 } },
      controller: { values: ["mine"] },
      kind: { values: ["Draw"] },
    },
    needs: [["amount", "controller"]],
  });
  assert.deepEqual(CardEffect.variants[""].keys.trigger.values, ["Main", "OnPlay"]);
  assert.deepEqual(files.customScriptActionExamplesText.Draw, { cardId: "X-1", action: draw(1) });
});

test("rejects fractions in official effects", () => {
  const effects = { "X-1": { effects: [{ trigger: "OnPlay", actions: [{ kind: "GainMemory", amount: 0.5 }] }] } };
  assert.throws(() => buildScriptFiles({ effects }), /fraction/);
});
