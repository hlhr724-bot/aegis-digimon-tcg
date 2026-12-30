import { normalizeClauseText } from "#api/customCards/suggestion/normalizeClauseText";
import { readAssemblyRecipes } from "#api/customCards/suggestion/readAssemblyRecipes";
import { readDigivolutionPaths } from "#api/customCards/suggestion/readDigivolutionPaths";
import { readDigiXrosRecipe } from "#api/customCards/suggestion/readDigiXrosRecipe";
import { readDnaPaths } from "#api/customCards/suggestion/readDnaPaths";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";

type Requirements = Omit<ScriptPiece, "effects">;
type RequirementReader = { line: RegExp; read: (groups: Record<string, string>) => Requirements };

const reminders = [
  /digivolve unsuspended with the 2 specified digimon stacked on top of each other/,
  /if 2 such cards are linked together, stack the link card on top and digivolve/,
  /at the end of the burst digivolution turn, trash this digimon's top card/,
  /when you would play this card, you may place specified cards from your hand\/battle area under it\. each placed card reduces the play cost/,
].map(({ source }) => source);
const trailingReminder = new RegExp(String.raw`\s*\(?(?:${reminders.join("|")})\.?\)?\.?$`, "i");

const readers: readonly RequirementReader[] = [
  {
    line: /^(?:\[burst digivolve\] ?\[(?<name>[^\]]+)\] ?: ?cost (?<cost>\d+)|burst digivolve: (?<oldCost>\d+) from \[(?<oldName>[^\]]+)\]) by returning 1 \[(?<tamer>[^\]]+)\] to (?:the |your )?hand$/i,
    read: ({ name, oldName = "", cost, oldCost, tamer = "" }) => ({
      digivolutionRequirement: [
        {
          namesExact: [name ?? oldName],
          cost: Number(cost ?? oldCost),
          isAlternate: true,
          burstDigivolve: { returnTamerNamesExact: [tamer] },
        },
      ],
    }),
  },
  {
    line: /^(?:\[digivolve\] ?(?<materials>.+?) ?: ?cost (?<cost>\d+)|digivolve: (?<oldCost>\d+) from (?<oldMaterials>.+))$/i,
    read: ({ materials, oldMaterials = "", cost, oldCost }) => ({
      digivolutionRequirement: readDigivolutionPaths({
        materials: materials ?? oldMaterials,
        cost: Number(cost ?? oldCost),
      }),
    }),
  },
  {
    line: /^(?:\[dna digivol(?:ve|ution)\] ?(?<materials>.+?) ?: ?cost (?<cost>\d+)|dna digivol(?:ve|ution): (?<oldCost>\d+) from (?<oldMaterials>.+))$/i,
    read: ({ materials, oldMaterials = "", cost, oldCost }) => ({
      dnaDigivolveRequirement: readDnaPaths({ materials: materials ?? oldMaterials, cost: Number(cost ?? oldCost) }),
    }),
  },
  {
    line: /^\[app fusion\] ?(?<names>\[[^\]]+\](?: ?& ?\[[^\]]+\])+) ?: ?cost (?<cost>\d+)$/i,
    read: ({ names = "", cost }) => ({
      appFusionRequirement: [
        { names: [...names.matchAll(/\[([^\]]+)\]/g)].map(([, name = ""]) => name), cost: Number(cost) },
      ],
    }),
  },
  {
    line: /^[[<]assembly -(?<reduceCost>\d+)[\]>] ?(?<materials>.+)$/i,
    read: ({ materials = "", reduceCost }) => ({
      assemblyRequirement: readAssemblyRecipes({ materials, reduceCost: Number(reduceCost) }),
    }),
  },
  {
    line: /^(?:[[<]digixros -(?<reduction>\d+)[\]>] ?|digixros -(?<oldReduction>\d+): )(?<materials>.+)$/i,
    read: ({ materials = "", reduction, oldReduction }) => {
      const recipe = readDigiXrosRecipe({ materials, reduction: Number(reduction ?? oldReduction) });
      return { digiXrosRequirement: recipe && [recipe] };
    },
  },
];

export function readRequirementLine(text: string): ScriptPiece | undefined {
  const line = normalizeClauseText(text)
    .replace(/^\((.*)\)$/, "$1")
    .replace(trailingReminder, "")
    .replace(/^<((?:dna |burst )?digivol\w+: .*)>$/i, "$1")
    .replace(/[.\s]+$/, "");
  if (line === "") {
    return { effects: [] };
  }
  for (const { line: pattern, read } of readers) {
    const groups = pattern.exec(line)?.groups;
    const requirements = groups && read(groups);
    if (requirements && Object.values(requirements).every((entries) => entries !== undefined)) {
      return { effects: [], ...requirements };
    }
  }
  return undefined;
}
