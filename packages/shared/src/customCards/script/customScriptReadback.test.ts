import { describe, expect, it, vi } from "vitest";
import { checkScriptGrammar } from "#shared/customCards/script/checkScriptGrammar";
import { customScriptReadbackMessages } from "#shared/customCards/script/customScriptReadbackMessages";
import type { ReadbackSegment, ReadbackValueSegment } from "#shared/customCards/script/CustomScriptReadback";
import { findReadbackTemplate } from "#shared/customCards/script/findReadbackTemplate";
import { getAuthorScript, type AuthorScript } from "#shared/customCards/script/getAuthorScript";
import { getScriptVariantName } from "#shared/customCards/script/getScriptVariantName";
import { officialScriptGrammar } from "#shared/customCards/script/officialScriptGrammar";
import { readCustomScript } from "#shared/customCards/script/readCustomScript";
import { renderCustomScriptReadback } from "#shared/customCards/script/renderCustomScriptReadback";
import type { ScriptValue } from "#shared/customCards/script/ScriptValue";
import { compiledEffects } from "#shared/effects/data";

vi.setConfig({ testTimeout: 120_000 });

const officialScripts = Object.entries(compiledEffects).map(
  ([cardId, compiled]) => [cardId, getAuthorScript(compiled)] as const,
);

function readText(script: unknown): string {
  return renderCustomScriptReadback({ readback: readCustomScript(script as AuthorScript) });
}

function collectSegments(segments: readonly ReadbackSegment[]): ReadbackSegment[] {
  return segments.flatMap((segment) => [
    segment,
    ...(segment.type === "text" ? collectSegments(Object.values(segment.params).flat()) : []),
  ]);
}

function getValueAt({ script, path }: { script: unknown; path: readonly (string | number)[] }): unknown {
  return path.reduce<unknown>((value, key) => (value as Record<string | number, unknown>)[key], script);
}

function isEditable({ value, allowed }: ReadbackValueSegment): boolean {
  if (typeof value === "string") {
    return allowed.text !== undefined || allowed.values?.includes(value) === true;
  }
  if (typeof value === "number") {
    return allowed.number !== undefined && value >= allowed.number.min && value <= allowed.number.max;
  }
  return value === null || allowed.booleans?.includes(value) === true;
}

describe("custom script readback", () => {
  it("reads every official script back with known messages and real editable values", () => {
    const failures: string[] = [];
    for (const [cardId, script] of officialScripts) {
      const { effects, cardDetails } = readCustomScript(script);
      const segments = collectSegments([
        ...cardDetails.flatMap((detail) => detail.segments),
        ...effects.flatMap(({ trigger, frequency, optional, condition, cost, details, actions }) => [
          ...[trigger, frequency, optional, condition, cost].flatMap((part) => part ?? []),
          ...details.flat(),
          ...actions.flatMap((action) => action.segments),
        ]),
      ]);
      for (const segment of segments) {
        if (segment.type === "text" && !Object.hasOwn(customScriptReadbackMessages, segment.key)) {
          failures.push(`${cardId}: no message for ${segment.key}`);
        }
        if (
          segment.type === "value" &&
          (getValueAt({ script, path: segment.path }) !== segment.value || !isEditable(segment))
        ) {
          failures.push(`${cardId}: ${segment.path.join(".")} is not editable`);
        }
      }
      if (/[{}]|undefined|customCards\./.test(readText(script))) {
        failures.push(`${cardId}: unreadable text`);
      }
    }
    expect(failures).toEqual([]);
  });

  it("covers at least 80% of official action occurrences with real sentences", async ({ annotate }) => {
    const uncovered = new Map<string, number>();
    let total = 0;
    for (const [, script] of officialScripts) {
      for (const { familyName, value } of checkScriptGrammar({ script: script as unknown as ScriptValue }).nodes) {
        const family = officialScriptGrammar.families[familyName];
        if (familyName !== "Action" || family === undefined) {
          continue;
        }
        total += 1;
        const variantName = getScriptVariantName({ family, value });
        if (findReadbackTemplate({ familyName, variantName, value }) === undefined) {
          uncovered.set(variantName, (uncovered.get(variantName) ?? 0) + 1);
        }
      }
    }
    const missing = [...uncovered.values()].reduce((sum, count) => sum + count, 0);
    const coverage = (total - missing) / total;
    const top = [...uncovered].sort(([, left], [, right]) => right - left).slice(0, 10);
    await annotate(
      `Readback templates cover ${(coverage * 100).toFixed(2)}% of ${total} actions. Uncovered: ${top.join(" ")}`,
    );
    expect(coverage).toBeGreaterThan(0.8);
  });

  it("writes plain sentences", () => {
    const target = { filter: { controller: "opponent", kind: ["Digimon"] }, count: 1 };
    const script = {
      effects: [
        {
          trigger: "OnPlay",
          frequency: "OncePerTurn",
          actions: [
            { kind: "Delete", target, optional: true },
            { kind: "Draw", controller: "mine", amount: 2, condition: { kind: "isYourTurn" } },
          ],
        },
      ],
    };
    expect(readText(script)).toBe(
      [
        "[On Play] | Once per turn",
        "- You may delete 1 of your opponent's Digimon.",
        "- If it is your turn, draw 2 cards.",
      ].join("\n"),
    );
  });

  it.each<[sentence: string, action: object]>([
    [
      "Delete 1 Digimon of any player",
      { kind: "Delete", target: { filter: { controller: "any", kind: ["Digimon"] }, count: 1 } },
    ],
    [
      "Trash 2 cards in your hand",
      { kind: "Trash", target: { filter: { controller: "mine", zone: "hand" }, count: 2 } },
    ],
    [
      "Return all of your opponent's suspended Tamers to the hand",
      {
        kind: "Return",
        target: { filter: { controller: "opponent", kind: ["Tamer"], suspended: true }, count: "all" },
        to: "hand",
      },
    ],
    [
      "If your opponent has a Digimon, gain 1 memory",
      {
        kind: "GainMemory",
        amount: 1,
        condition: { kind: "opponentHas", filter: { controller: "opponent", kind: ["Digimon"] } },
      },
    ],
    [
      "If your security stack has at most 3 cards, gain 1 memory",
      {
        kind: "GainMemory",
        amount: 1,
        condition: { kind: "zoneCount", seat: "mine", zone: "security", op: "lte", value: 3 },
      },
    ],
    [
      "This card gains <Security Attack +1> for the turn",
      {
        kind: "GainKeyword",
        target: { filter: { isSelfRef: true }, count: 1, isSelf: true },
        keyword: { keyword: "SecurityAttack", amount: 1 },
        duration: "forTheTurn",
      },
    ],
    [
      "By suspending this card, 1 of your opponent's Digimon gets -2000 DP for the turn",
      {
        kind: "ModifyDP",
        target: { filter: { controller: "opponent", kind: ["Digimon"] }, count: 1 },
        amount: -2000,
        duration: "forTheTurn",
        cost: { kind: "suspend", target: { filter: { isSelfRef: true }, count: 1, isSelf: true } },
      },
    ],
    [
      "When one of your Tamers is played, gain 1 memory",
      {
        kind: "SubTrigger",
        event: "whenPlayed",
        sourceFilter: { controller: "mine", kind: ["Tamer"] },
        actions: [{ kind: "GainMemory", amount: 1 }],
      },
    ],
    [
      "When this card would leave the battle area, gain 1 memory",
      {
        kind: "Replacement",
        event: "wouldLeavePlay",
        sourceFilter: { isSelfRef: true },
        actions: [{ kind: "GainMemory", amount: 1 }],
      },
    ],
    [
      "You may: 1 of your Digimon can't attack",
      {
        kind: "Restrict",
        optional: true,
        target: { filter: { controller: "mine", kind: ["Digimon"] }, count: 1 },
        restriction: "attack",
      },
    ],
  ])("reads an action as: %s", (sentence, action) => {
    expect(readText({ effects: [{ trigger: "Main", actions: [action] }] })).toBe(`[Main]\n- ${sentence}.`);
  });

  it.each<[sentence: string, cardFields: object]>([
    [
      "Can digivolve from a level 3 card with [Aquatic] trait for a cost of 2 as an alternate way",
      { digivolutionRequirement: [{ level: 3, traits: ["Aquatic"], cost: 2, isAlternate: true }] },
    ],
    [
      "Can digivolve from a Blue Tamer card for a cost of 2 as an alternate way",
      { digivolutionRequirement: [{ cost: 2, isAlternate: true, baseIsTamer: true, baseColors: ["Blue"] }] },
    ],
    [
      "Can digivolve from a level 5 card with [Monzaemon] in the name without [X Antibody] trait for a cost of 0",
      { digivolutionRequirement: [{ level: 5, names: ["Monzaemon"], excludeTraits: ["X Antibody"], cost: 0 }] },
    ],
    [
      "Can digivolve from a card named [ShineGreymon] for a cost of 0 (burst digivolve by returning a Tamer named [Marcus Damon] to the hand)",
      {
        digivolutionRequirement: [
          { namesExact: ["ShineGreymon"], cost: 0, burstDigivolve: { returnTamerNamesExact: ["Marcus Damon"] } },
        ],
      },
    ],
    ["Can link to a card with [Appmon] trait for a cost of 1", { linkRequirement: [{ traits: ["Appmon"], cost: 1 }] }],
    [
      "Can DNA digivolve from a level 4 Blue card and a level 4 Green card for a cost of 0",
      {
        dnaDigivolveRequirement: [
          {
            cost: 0,
            materials: [
              { color: "Blue", level: 4 },
              { color: "Green", level: 4 },
            ],
          },
        ],
      },
    ],
    [
      "Can App Fuse from two different cards named [Globemon] or [Charismon] for a cost of 0",
      { appFusionRequirement: [{ names: ["Globemon", "Charismon"], cost: 0 }] },
    ],
    [
      "Can DNA digivolve from a level 6 card with [Greymon] in the name and a card named [Kazuchimon] for a cost of 0",
      {
        dnaDigivolveRequirement: [
          { cost: 0, materials: [{ level: 6, names: ["Greymon"] }, { namesExact: ["Kazuchimon"] }] },
        ],
      },
    ],
    [
      "Can DigiXros with a card named [Shoutmon] and a level 5 card with [Cyborg] trait, for 2 less play cost per card",
      { digiXrosRequirement: [{ materials: [{ names: ["Shoutmon"] }, { level: 5, traits: ["Cyborg"] }], count: 2 }] },
    ],
    [
      "Can DigiXros with a card with [Bagra Army] trait (up to 1), for 2 less play cost per card",
      { digiXrosRequirement: [{ materials: [{ traits: ["Bagra Army"] }], count: 2, maxMaterials: 1 }] },
    ],
    [
      "Can DigiXros with a card with [Xros Heart] trait with different card numbers (any number), for 1 less play cost per card",
      {
        digiXrosRequirement: [
          { materials: [{ traits: ["Xros Heart"], differentCardNumbers: true }], count: "∞", costReduction: 1 },
        ],
      },
    ],
    [
      "Can be played with Assembly with 3 Digimon cards of level 4 or lower with [Huckmon] in the text or with [ME] trait with different names, for 5 less play cost",
      {
        assemblyRequirement: [
          {
            reduceCost: 5,
            materials: [
              {
                count: 3,
                kinds: ["Digimon"],
                levelMax: 4,
                nameOrTrait: [
                  { tokens: ["Huckmon"], match: "text" },
                  { tokens: ["ME"], match: "trait" },
                ],
                differentNames: true,
              },
            ],
          },
        ],
      },
    ],
    [
      "Can digivolve from a card named [Phantomon] for a cost of 6 (while you have at least 1 Tamer named [Violet Inboots])",
      {
        digivolutionRequirement: [
          {
            namesExact: ["Phantomon"],
            cost: 6,
            controllerControls: { kind: ["Tamer"], namesExact: ["Violet Inboots"], min: 1 },
          },
        ],
      },
    ],
  ])("reads a requirement as: %s", (sentence, cardFields) => {
    expect(readText({ ...cardFields, effects: [] })).toBe(sentence);
  });

  it("reads keywords inside tight angle brackets", () => {
    const keywords = [{ keyword: "Blocker" }, { keyword: "SecurityAttack", amount: 1 }];
    expect(readText({ effects: [{ trigger: "Static", keywords, actions: [] }] })).toBe(
      "Always active | Has <Blocker> and <Security Attack +1>",
    );
  });

  it.each([
    ["Place this card as digivolution cards (from the top of the deck)", { fromDeckTop: true }],
    ["Place this card as digivolution cards (not from deck top)", { fromDeckTop: false }],
    ["Place this card as digivolution cards (shed own cards)", { shedOwnCards: true }],
  ])("reads a yes or no setting as: %s", (sentence, setting) => {
    const place = { kind: "PlaceUnder", target: { filter: { isSelfRef: true }, count: 1, isSelf: true }, ...setting };
    expect(readText({ effects: [{ trigger: "Main", actions: [place] }] })).toBe(`[Main]\n- ${sentence}.`);
  });

  it("keeps values that no sentence mentions", () => {
    const script = {
      effects: [{ trigger: "Main", actions: [{ kind: "SetTurnEndMemory", minimum: 1 }] }],
    };
    expect(readText(script)).toBe("[Main]\n- The turn ends at 1 memory.");
  });
});
