import { describe, expect, it } from "vitest";
import { customScriptLimits } from "#shared/customCards/script/customScriptLimits";
import type { CustomScriptProblem } from "#shared/customCards/script/CustomScriptProblem";
import type { CustomScriptValidation } from "#shared/customCards/script/CustomScriptValidation";
import { validateCustomScript } from "#shared/customCards/script/validateCustomScript";
import { validateCustomScriptText } from "#shared/customCards/script/validateCustomScriptText";

const opponentDigimon = { filter: { controller: "opponent", kind: ["Digimon"] }, count: 1 };

function buildScript({ action, trigger = "OnPlay" }: { action: unknown; trigger?: string }) {
  return { effects: [{ trigger, actions: [action] }] };
}

function getProblems(result: Pick<CustomScriptValidation, "isValid">): CustomScriptProblem[] {
  return "problems" in result ? (result.problems as CustomScriptProblem[]) : [];
}

function buildNestedCondition(depth: number): unknown {
  let condition: unknown = { kind: "isYourTurn" };
  for (let level = 0; level < depth; level += 1) {
    condition = { kind: "not", condition };
  }
  return condition;
}

const draw = { kind: "Draw", controller: "mine", amount: 1 };
const ownPlayCostReduction = {
  kind: "Replacement",
  event: "wouldBePlayed",
  mode: "reduceCost",
  amount: 2,
  sourceFilter: { isSelfRef: true },
};
const actionPath = ["effects", 0, "actions", 0];

type RejectedAction = [
  description: string,
  action: unknown,
  code: string,
  path: (string | number)[],
  suggestion: string | undefined,
];

const rejectedActions: RejectedAction[] = [
  [
    "an unknown action",
    { kind: "TrashDigivolutionCards", target: opponentDigimon },
    "unknown_kind",
    ["kind"],
    "TrashDigivolution",
  ],
  ["an unknown key", { ...draw, amuont: 1 }, "unknown_key", ["amuont"], "amount"],
  ["an unknown listed value", { ...draw, controller: "oponent" }, "unknown_value", ["controller"], "opponent"],
  [
    "an unknown event",
    { kind: "SubTrigger", event: "whenPlayd", actions: [draw] },
    "unknown_value",
    ["event"],
    "whenPlayed",
  ],
  ["a wrong type", { ...draw, amount: "1" }, "wrong_type", ["amount"], undefined],
  [
    "text where a list belongs",
    { kind: "Delete", target: { ...opponentDigimon, filter: { kind: "Digimon" } } },
    "wrong_type",
    ["target", "filter", "kind"],
    undefined,
  ],
  ["a list where text belongs", { ...draw, controller: ["mine"] }, "wrong_type", ["controller"], undefined],
  ["a list as the kind", { ...draw, kind: ["Draw"] }, "wrong_type", ["kind"], undefined],
  ["a missing kind", { amount: 1 }, "missing_key", [], undefined],
  ["a missing key", { kind: "Draw", controller: "mine" }, "missing_key", [], undefined],
  ["a missing event", { kind: "SubTrigger", actions: [draw] }, "missing_key", [], undefined],
  ["a huge number", { ...draw, amount: 1e9 }, "out_of_range", ["amount"], undefined],
  ["a negative count", { ...draw, amount: -1 }, "out_of_range", ["amount"], undefined],
  ["a fraction", { ...draw, amount: 1.5 }, "not_a_whole_number", ["amount"], undefined],
  ["a number that is not finite", { ...draw, amount: Infinity }, "wrong_type", ["amount"], undefined],
  ["a function", { ...draw, amount: () => 1 }, "wrong_type", ["amount"], undefined],
  ["a class instance", { ...draw, condition: new Date(0) }, "wrong_type", ["condition"], undefined],
  ["null", { ...draw, condition: null }, "wrong_type", ["condition"], undefined],
  ["a reserved key", { ...draw, constructor: 1 }, "forbidden_key", ["constructor"], undefined],
  ["an inherited property name", { kind: "toString" }, "unknown_kind", ["kind"], undefined],
  [
    "an unbound reference",
    { kind: "Delete", target: { ...opponentDigimon, fromSelectionRef: "chosen" } },
    "unknown_reference",
    ["target", "fromSelectionRef"],
    undefined,
  ],
  [
    "a reference with pattern characters",
    { kind: "SelectBind", target: { ...opponentDigimon, bindAs: "(a+)+$" } },
    "invalid_text",
    ["target", "bindAs"],
    undefined,
  ],
  [
    "a very long name",
    { kind: "Delete", target: { count: 1, filter: { names: ["a".repeat(61)] } } },
    "invalid_text",
    ["target", "filter", "names", 0],
    undefined,
  ],
  ["a control character", { ...draw, raw: "Draw\u0000 1" }, "invalid_text", ["raw"], undefined],
  ["text that reverses direction", { ...draw, raw: "Draw \u202E 1" }, "invalid_text", ["raw"], undefined],
  ["the raw fallback action", { kind: "RawUnparsed", raw: "Win" }, "unknown_kind", ["kind"], undefined],
  [
    "the raw fallback condition",
    { ...draw, condition: { kind: "raw", raw: "Win" } },
    "unknown_kind",
    ["condition", "kind"],
    undefined,
  ],
];

describe("custom script validation", () => {
  it("accepts an empty script and sets the bookkeeping fields itself", () => {
    expect(validateCustomScript({ effects: [], coverage: "none", residual: ["anything"], cardId: "BT1-001" })).toEqual({
      isValid: true,
      script: { effects: [], coverage: "full", residual: [] },
    });
  });

  it.each(rejectedActions)("rejects %s", (_, action, code, path, suggestion) => {
    const problems = getProblems(validateCustomScript(buildScript({ action })));
    expect(problems).toContainEqual(expect.objectContaining({ code, path: [...actionPath, ...path] }));
    expect(problems[0]?.suggestion).toBe(suggestion);
  });

  it.each([
    { input: null },
    { input: undefined },
    { input: 1 },
    { input: "effects" },
    { input: [] },
    { input: new Map() },
  ])("rejects $input as a script", ({ input }) => {
    expect(getProblems(validateCustomScript(input))).toHaveLength(1);
  });

  it("rejects an unknown trigger with a suggestion", () => {
    expect(getProblems(validateCustomScript(buildScript({ action: draw, trigger: "OnPlayed" })))).toEqual([
      expect.objectContaining({ code: "unknown_value", path: ["effects", 0, "trigger"], suggestion: "OnPlay" }),
    ]);
  });

  it("rejects prototype keys in JSON text", () => {
    const text = '{"effects":[],"__proto__":{"effects":[]}}';
    expect(getProblems(validateCustomScriptText(text))).toEqual([
      expect.objectContaining({ code: "forbidden_key", path: ["__proto__"], line: 1, column: 15 }),
    ]);
    expect(getProblems(validateCustomScript(JSON.parse(text)))[0]?.code).toBe("forbidden_key");
  });

  it("rejects scripts that are too large, too deep or have too many parts", () => {
    const large = buildScript({ action: { ...draw, raw: "a".repeat(17 * 1024) } });
    expect(getProblems(validateCustomScript(large))[0]?.code).toBe("too_large");
    expect(getProblems(validateCustomScriptText(JSON.stringify(large)))[0]?.code).toBe("too_large");
    const wide = buildScript({ action: { ...draw, raw: "\u20AC".repeat(6 * 1024) } });
    expect(getProblems(validateCustomScript(wide))[0]?.code).toBe("too_large");
    const deep = buildScript({ action: { ...draw, condition: buildNestedCondition(5000) } });
    expect(getProblems(validateCustomScript(deep))[0]?.code).toBe("too_deep");
    const manyParts = { effects: Array.from({ length: customScriptLimits.partsMax + 1 }, () => 0) };
    expect(getProblems(validateCustomScript(manyParts))[0]?.code).toBe("too_many_parts");
    const cycle: Record<string, unknown> = {};
    cycle.effects = [cycle];
    expect(getProblems(validateCustomScript(cycle))[0]?.code).toBe("too_deep");
    const nestingBomb = "[".repeat(60_000);
    expect(getProblems(validateCustomScriptText(nestingBomb))[0]?.code).toBe("too_deep");
  });

  it("copies the input, so later changes cannot reach the accepted script", () => {
    const input = buildScript({ action: { ...draw } });
    const result = validateCustomScript(input);
    Object.assign(input.effects[0]?.actions[0] as object, { amount: 1000 });
    expect(result.isValid && result.script.effects[0]?.actions[0]).toEqual(draw);
  });

  it("reads a changing property only once", () => {
    let reads = 0;
    const action = {
      ...draw,
      get amount() {
        reads += 1;
        return reads === 1 ? 1 : 1e9;
      },
    };
    const result = validateCustomScript(buildScript({ action }));
    expect(result.isValid && result.script.effects[0]?.actions[0]).toEqual(draw);
  });

  it("reports shapes that only listed official cards may use", () => {
    const reduction = { kind: "Replacement", event: "wouldBePlayed", mode: "reduceCost", amount: 2 };
    const ownReduction = { ...reduction, condition: { kind: "isYourTurn" } };
    expect(getProblems(validateCustomScript(buildScript({ action: ownReduction, trigger: "Static" })))).toEqual([
      { code: "not_available_for_custom_cards", path: actionPath },
    ]);
    const digivolution = {
      kind: "Replacement",
      event: "wouldDigivolve",
      actions: [{ ...reduction, event: "wouldDigivolve" }],
    };
    expect(getProblems(validateCustomScript(buildScript({ action: digivolution, trigger: "Static" })))[0]?.code).toBe(
      "not_available_for_custom_cards",
    );
    expect(validateCustomScript(buildScript({ action: digivolution, trigger: "YourTurn" })).isValid).toBe(true);
  });

  it.each<[description: string, changes: object]>([
    ["a condition", { condition: { kind: "isYourTurn" } }],
    ["scaling", { scaling: { per: 1, unit: "cards", filter: { controller: "opponent", kind: ["Digimon"] } } }],
    ["a cost", { cost: { kind: "suspend", target: { count: 1, filter: { controller: "mine", kind: ["Digimon"] } } } }],
  ])("lets a card reduce its own play cost with %s", (_, changes) => {
    const action = { ...ownPlayCostReduction, ...changes };
    expect(validateCustomScript(buildScript({ action, trigger: "Static" }))).toMatchObject({ isValid: true });
  });

  const suspendCost = { kind: "suspend", target: { count: 1, filter: { controller: "mine", kind: ["Digimon"] } } };
  const whileYourTurn = { condition: { kind: "isYourTurn" } };
  const playedCardFilter = { sourceFilter: { isSelfRef: true, controllerDefault: "mine" } };

  it.each<[description: string, action: object, effect: object]>([
    ["no cost, condition or scaling", {}, {}],
    ["both a cost and a condition", { ...whileYourTurn, cost: suspendCost }, {}],
    ["a cost the engine cannot take here", { cost: { ...suspendCost, kind: "place" } }, {}],
    ["a wider filter", { ...whileYourTurn, ...playedCardFilter }, {}],
    ["a choice that the engine would skip", { ...whileYourTurn, optional: true }, {}],
    ["nested actions", { ...whileYourTurn, actions: [draw] }, {}],
    ["a condition on the effect", whileYourTurn, whileYourTurn],
    ["a cost on the effect", whileYourTurn, { cost: suspendCost }],
    ["an inherited effect", whileYourTurn, { isInherited: true }],
    ["another trigger", whileYourTurn, { trigger: "AllTurns" }],
    ["another action beside it", whileYourTurn, { actions: [{ ...ownPlayCostReduction, ...whileYourTurn }, draw] }],
  ])("refuses an own play cost reduction with %s", (_, action, effect) => {
    const script = {
      effects: [{ trigger: "Static", actions: [{ ...ownPlayCostReduction, ...action }], ...effect }],
    };
    expect(getProblems(validateCustomScript(script))).toContainEqual({
      code: "not_available_for_custom_cards",
      path: actionPath,
    });
  });

  const ownDigivolutionCost = {
    kind: "Replacement",
    event: "wouldDigivolve",
    into: { isSelfRef: true },
    actions: [{ kind: "Replacement", event: "wouldDigivolve", mode: "reduceCost", amount: 2 }],
  };

  it("lets a card reduce its own digivolution cost", () => {
    expect(validateCustomScript(buildScript({ action: ownDigivolutionCost, trigger: "Static" })).isValid).toBe(true);
  });

  it.each<[description: string, changes: object]>([
    ["another card as the result", { into: { controller: "mine", kind: ["Digimon"] } }],
    ["another action inside", { actions: [...ownDigivolutionCost.actions, draw] }],
  ])("refuses an own digivolution cost reduction with %s", (_, changes) => {
    const action = { ...ownDigivolutionCost, ...changes };
    expect(getProblems(validateCustomScript(buildScript({ action, trigger: "Static" })))).toContainEqual({
      code: "not_available_for_custom_cards",
      path: actionPath,
    });
  });

  it.each(["Red", "Blue", "Yellow", "Green", "Black", "Purple", "White"])(
    "lets a Digimon be treated as %s",
    (color) => {
      const target = { count: 1, filter: { isSelfRef: true }, isSelf: true };
      const action = { kind: "GrantStatic", grant: "color", tokens: [color], target };
      expect(validateCustomScript(buildScript({ action, trigger: "YourTurn" })).isValid).toBe(true);
      expect(getProblems(validateCustomScript(buildScript({ action: { ...action, tokens: ["Tide"] } })))).not.toEqual(
        [],
      );
    },
  );

  it("reports combinations that the rules engine does not run", () => {
    const choice = { kind: "Modal", choose: 1, options: [[draw], [draw]] };
    expect(validateCustomScript(buildScript({ action: choice })).isValid).toBe(true);
    expect(getProblems(validateCustomScript(buildScript({ action: { ...choice, choose: 3 } })))).toEqual([
      { code: "unsupported_combination", path: [...actionPath, "choose"] },
    ]);
    expect(getProblems(validateCustomScript(buildScript({ action: { ...choice, labels: ["One"] } })))).toEqual([
      { code: "unsupported_combination", path: [...actionPath, "labels"] },
    ]);
  });

  it("refuses a count inside the filter of another count", () => {
    const count = { per: 1, unit: "cards", filter: { controller: "any", zone: "digivolutionCards" } };
    const withHost = (hostFilter: object) => ({
      ...draw,
      scaling: { ...count, filter: { ...count.filter, hostFilter: { controller: "any", ...hostFilter } } },
    });
    const limitPath = [...actionPath, "scaling", "filter", "hostFilter"];
    expect(validateCustomScript(buildScript({ action: withHost({ playCostLte: 3 }) })).isValid).toBe(true);
    expect(getProblems(validateCustomScript(buildScript({ action: withHost({ playCostLteScaling: count }) })))).toEqual(
      [{ code: "unsupported_combination", path: [...limitPath, "playCostLteScaling"] }],
    );
    const levelComparison = { op: "lte", value: 3, scaling: count };
    expect(getProblems(validateCustomScript(buildScript({ action: withHost({ levelComparison }) })))).toEqual([
      { code: "unsupported_combination", path: [...limitPath, "levelComparison", "scaling"] },
    ]);
  });
});

describe("custom script text validation", () => {
  const text = `{
  "effects": [
    {
      "trigger": "OnPlay",
      "actions": [
        { "kind": "Draw", "controller": "mine", "amount": 99 }
      ]
    }
  ]
}`;

  it("points at the line and column of a problem", () => {
    expect(getProblems(validateCustomScriptText(text))).toEqual([
      expect.objectContaining({ code: "out_of_range", line: 6, column: 59, expected: { min: 1, max: 5 } }),
    ]);
  });

  it("points at an unknown key and at the part that misses a key", () => {
    const wrongKey = text.replace('"amount": 99', '"amounts": 1');
    expect(getProblems(validateCustomScriptText(wrongKey))).toEqual([
      expect.objectContaining({ code: "unknown_key", line: 6, column: 49 }),
      expect.objectContaining({ code: "missing_key", line: 6, column: 9, expected: { keys: ["amount"] } }),
    ]);
  });

  it("rejects duplicate keys", () => {
    const repeated = text.replace('"amount": 99', '"amount": 1, "amount": 2');
    expect(getProblems(validateCustomScriptText(repeated))).toEqual([
      expect.objectContaining({ code: "duplicate_key", path: [...actionPath, "amount"], line: 6, column: 62 }),
    ]);
  });

  it.each([
    ["", 1, 1],
    ['{"effects": [}', 1, 14],
    ['{\n  "effects": []\n', 3, 1],
    ['{"effects": []} true', 1, 17],
    ['{"effects": [],}', 1, 16],
    ['{"effects": "open', 1, 18],
    ['{"effects": 01}', 1, 14],
    ['{"effects": NaN}', 1, 13],
    ["{'effects': []}", 1, 2],
    ['{"effects": "\\x"}', 1, 13],
  ])("points at the syntax error in %j", (source, line, column) => {
    expect(getProblems(validateCustomScriptText(source))).toEqual([
      expect.objectContaining({ code: "invalid_json", line, column }),
    ]);
  });

  it("returns canonical text that validates to the same text", () => {
    const compact = JSON.stringify(JSON.parse(text.replace("99", "2")));
    const result = validateCustomScriptText(compact);
    expect(result.isValid && result.text).toBe(
      `${text.replace("99", "2").replace(/\{ ("kind".*) \}/, (_, body: string) => `{\n          ${body.replaceAll(", ", ",\n          ")}\n        }`)}\n`,
    );
    expect(result.isValid && validateCustomScriptText(result.text)).toEqual(result);
  });
});
