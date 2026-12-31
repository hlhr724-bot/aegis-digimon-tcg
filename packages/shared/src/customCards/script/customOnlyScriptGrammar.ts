import { CustomTextSection } from "#shared/customCards/CustomTextSection";
import type { ScriptGrammar } from "#shared/customCards/script/ScriptGrammar";
import { CardColor } from "#shared/schema/enums";

const customKeywordList = { array: { min: 1, max: 4, items: { text: "customKeyword" } } } as const;
const customTokenList = { array: { min: 1, max: 4, items: { text: "customToken" } } } as const;
const flag = { booleans: [true, false] };
const dpLimit = { number: { min: 1, max: 15000 } };
const dpChange = { number: { min: -15000, max: 15000 } };
const colorLimit = { number: { min: 1, max: 7 } };
const colorNames = Object.values(CardColor).filter((color) => color !== CardColor.None);
const colorList = { array: { min: 1, max: colorNames.length, items: { values: colorNames } } };
const lowerCaseColors = colorNames.map((color) => color.toLowerCase());
const fewestCounted = { number: { min: 1, max: 15 } };

export const customOnlyScriptGrammar: ScriptGrammar = {
  builtInReferences: [],
  families: {
    CompiledCard: {
      variants: {
        "": {
          keys: {
            printedOnly: { array: { min: 1, max: 20, items: { text: "prose" } } },
            printedOnlyClauses: { array: { min: 1, max: 20, items: { family: "PrintedOnlyClause" } } },
          },
        },
      },
    },
    CardEffect: { variants: { "": { keys: { customKeywords: customKeywordList } } } },
    Filter: {
      variants: {
        "": {
          keys: {
            customKeywords: customKeywordList,
            excludeCustomKeywords: customKeywordList,
            dpAtMost: dpLimit,
            colorCount: colorLimit,
            colorCountMin: colorLimit,
          },
        },
      },
    },
    "DigiXrosMaterial.nameOrTrait": { variants: { "": { keys: { match: { values: ["name"] } } } } },
    DigivolutionRequirement: {
      variants: { "": { keys: { colors: colorList, minNameStackMatch: { values: ["contains", "exact"] } } } },
    },
    "PlayWithoutCostAction.dpCeilingModifier": { variants: { "": { keys: { amount: dpLimit } } } },
    Scaling: { variants: { "": { keys: { bonus: dpChange, floor: fewestCounted } } } },
    "Scaling+amount": { variants: { "": { keys: { amount: dpChange, bonus: dpChange, floor: fewestCounted } } } },
    "DnaDigivolveRequirement.materials": { variants: { "": { keys: {}, needs: [["level"]] } } },
    GrantStaticObjectGrant: {
      variants: {
        undefined: {
          keys: { color: { values: [...lowerCaseColors, ...colorNames.map((color) => `otherThan${color}`)] } },
        },
      },
    },
    Condition: {
      variants: {
        triggerPlayedByEffectSource: { keys: { filter: { family: "Filter" } }, needs: [["filter"]] },
        selfHasCustomKeyword: {
          keys: {
            kind: { values: ["selfHasCustomKeyword"] },
            customKeyword: { text: "customKeyword" },
            raw: { text: "prose" },
          },
          needs: [["customKeyword"]],
        },
      },
    },
    Action: {
      variants: {
        Delete: { keys: { dpCeiling: dpLimit } },
        Digivolve: {
          keys: {
            asLevel: { number: { min: 1, max: 8 } },
            placementCost: { family: "DigivolutionRequirement.placementCost" },
          },
        },
        DigivolveViaPlacement: { keys: {}, needs: [["into", "placeCost"]] },
        DeleteByDPBudget: { keys: { baseBudget: dpLimit } },
        DynamicDigivolutionNames: { keys: { levelMax: { number: { min: 1, max: 7 } } } },
        "GrantStatic/color": { keys: { tokens: colorList } },
        MinDpFloor: { keys: { floor: dpLimit } },
        PayMemoryUpTo: { keys: { amount: dpLimit } },
        RepeatPerCount: { keys: { times: { number: { min: 1, max: 15 } } }, needs: [["action", "times"]] },
        WaiveColorRequirement: { keys: { color: { values: lowerCaseColors } } },
        GainCustomKeyword: {
          keys: {
            kind: { values: ["GainCustomKeyword"] },
            customKeyword: { text: "customKeyword" },
            target: { family: "Target" },
            duration: { values: ["forTheTurn", "permanent", "untilOpponentTurnEnd", "untilYourTurnEnd"] },
            includeLaterEntrants: flag,
            condition: { family: "Condition" },
            cost: { family: "Cost" },
            optional: flag,
            abortOnDecline: flag,
            raw: { text: "prose" },
            effectTextPart: { text: "prose" },
          },
          needs: [["customKeyword", "duration", "target"]],
        },
        PlayCustomToken: {
          keys: {
            kind: { values: ["PlayCustomToken"] },
            customTokens: customTokenList,
            count: { number: { min: 1, max: 4 } },
            payCost: flag,
            placedAs: { values: ["opponentDigimon"] },
            suspended: flag,
            bindResultAs: { text: "binds" },
            scaling: { family: "Scaling" },
            condition: { family: "Condition" },
            cost: { family: "Cost" },
            optional: flag,
            payCostBeforeOptional: flag,
            abortOnDecline: flag,
            raw: { text: "prose" },
            effectTextPart: { text: "prose" },
          },
          needs: [["count", "customTokens", "payCost"]],
        },
      },
    },
    PrintedOnlyClause: {
      variants: {
        "": {
          keys: {
            section: { values: Object.values(CustomTextSection).map(({ value }) => value) },
            text: { text: "prose" },
            occurrence: { number: { min: 0, max: 999 } },
          },
          needs: [["section", "text", "occurrence"]],
        },
      },
    },
  },
};
