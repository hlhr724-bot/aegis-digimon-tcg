import type { Action } from "@aegis/shared/effects/ir/actions/action";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import type { Filter, Target } from "@aegis/shared/effects/ir/filters/filter";
import { registerIrCard } from "#api/engine/effects/interpreter";

const self: Target = { filter: { isSelfRef: true }, count: 1, isSelf: true };
const blocker: Filter = { controller: "mine", kind: ["Digimon"], keywords: ["Blocker"] };

const deleteThenProtect: Action[] = [
  {
    kind: "Delete",
    effectTextPart: "Delete 1 of your opponent's highest level Digimon.",
    target: { filter: { controller: "opponent", kind: ["Digimon"], superlative: "highestLevel" }, count: 1 },
  },
  {
    kind: "GrantImmunity",
    effectTextPart:
      "Then, by suspending 1 of your Digimon with ＜Blocker＞, your opponent's effects don't affect this Digimon until their turn ends.",
    target: self,
    cost: { kind: "suspend", target: { filter: blocker, count: 1 } },
    optional: true,
    immuneFrom: "opponentEffects",
    duration: "untilOpponentTurnEnd",
  },
];

export const compiled: CompiledCard = {
  effects: [
    {
      trigger: "Static",
      actions: [],
      keywords: [{ keyword: "Execute" }, { keyword: "Reboot" }, { keyword: "Blocker" }],
    },
    { trigger: "OnPlay", actions: deleteThenProtect },
    { trigger: "WhenDigivolving", actions: deleteThenProtect },
    {
      trigger: "AllTurns",
      frequency: "OncePerTurn",
      actions: [
        {
          kind: "SubTrigger",
          event: "whenSuspended",
          sourceFilter: blocker,
          actions: [
            {
              kind: "CostGatedBlock",
              effectTextPart:
                "When any of your Digimon with ＜Blocker＞ suspend, by unsuspending this Digimon, until your turn ends, this Digimon can't be deleted and gets +3000 DP.",
              cost: { kind: "unsuspend", target: self },
              optional: true,
              actions: [
                { kind: "Restrict", target: self, restriction: "beDeleted", duration: "untilYourTurnEnd" },
                { kind: "ModifyDP", target: self, amount: 3000, duration: "untilYourTurnEnd" },
              ],
            },
          ],
        },
      ],
    },
  ],
  coverage: "full",
  residual: [],
  dnaDigivolveRequirement: [
    { cost: 0, materials: [{ level: 6, names: ["Craniamon"] }, { namesExact: ["Enbarrmon"] }] },
  ],
  assemblyRequirement: [
    {
      reduceCost: 6,
      materials: [
        { count: 1, namesExact: ["Craniamon"] },
        { count: 1, namesExact: ["Enbarrmon"] },
      ],
    },
  ],
};

registerIrCard("EX14-036", compiled);
