import type { ScriptRequirementKey } from "@aegis/shared/customCards/ScriptRequirementKey";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";

type Requirements = Pick<CompiledCard, ScriptRequirementKey>;
type Params = { key: ScriptRequirementKey; text: string };

const LINE_LABEL = /^\s*\(?(?:\[[^\]]*\]|[<＜][^>＞]*[>＞])/;
const PRINTED_AMOUNT = /(?:cost\s*|-|:\s*)(\d+)/i;
const DEFAULT_AMOUNT = 2;

export function createExampleRequirement({ key, text }: Params): Requirements {
  const names = [...text.replace(LINE_LABEL, "").matchAll(/\[([^\]]+)\]/g)].map(([, name = ""]) => name);
  const [first = "Agumon", second = "Gabumon"] = names;
  const amount = Number(PRINTED_AMOUNT.exec(text)?.[1] ?? DEFAULT_AMOUNT);
  const isBurst = /burst/i.test(text);
  const examples: Requirements = {
    digivolutionRequirement: [
      {
        namesExact: [first],
        cost: amount,
        isAlternate: true,
        ...(isBurst && { burstDigivolve: { returnTamerNamesExact: [second] } }),
      },
    ],
    baseGrantedDigivolve: undefined,
    dnaDigivolveRequirement: [{ cost: 0, materials: [{ namesExact: [first] }, { namesExact: [second] }] }],
    appFusionRequirement: [{ names: [first, second], cost: 0 }],
    assemblyRequirement: [
      { materials: [{ count: 1, nameOrTrait: [{ tokens: [first], match: "name" }] }], reduceCost: amount },
    ],
    digiXrosRequirement: [{ materials: [{ names: [first] }, { names: [second] }], count: amount }],
  };
  return { [key]: examples[key] };
}
