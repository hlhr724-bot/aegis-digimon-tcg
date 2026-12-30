import type { Filter } from "@aegis/shared/effects/ir/filters/filter";
import type { ClauseTemplate } from "#api/customCards/suggestion/ClauseTemplate";
import { normalizeSentencePart } from "#api/customCards/suggestion/normalizeSentencePart";
import { readPartWordings } from "#api/customCards/suggestion/readPartWordings";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";
import { SentencePart } from "#api/customCards/suggestion/SentencePart";
import type { TimingFrame } from "#api/customCards/suggestion/TimingFrame";

type Params = { clause: ClauseTemplate; frame: TimingFrame };
const useOnAttack =
  /^when (?:one|any) of your \{cards\} attacks?,<delay>[・-] ?you may use # \{cards\} from (hand|trash) ignoring color requirements and without paying the cost$/;

export function readDelayEffect({ clause, frame }: Params): ScriptPiece | undefined {
  const [wording] = readPartWordings({ clause, part: SentencePart.ACTION.value });
  if (!wording || wording.phrases.length !== 2 || wording.values.length !== 1 || wording.values[0] !== 1) {
    return undefined;
  }
  const source = useOnAttack.exec(normalizeSentencePart(wording.template))?.[1];
  if (source !== "hand" && source !== "trash") {
    return undefined;
  }
  const [attacker, option] = wording.phrases.map((phrase): Filter => JSON.parse(phrase));
  if (
    attacker?.kind?.length !== 1 ||
    attacker.kind[0] !== "Digimon" ||
    option?.kind?.length !== 1 ||
    option.kind[0] !== "Option"
  ) {
    return undefined;
  }
  return {
    effects: frame.effects.map((effect) => ({
      ...effect,
      keywords: [{ keyword: "Delay", raw: "＜Delay＞" }],
      actions: [
        {
          kind: "SubTrigger",
          event: "whenAttacking",
          sourceFilter: { ...attacker, controller: "mine" },
          actions: [
            {
              kind: "UseOptionWithoutCost",
              filter: { ...option, controller: "mine" },
              from: [source],
              payCost: false,
              waiveColorRequirement: true,
              optional: true,
            },
          ],
        },
      ],
    })),
  };
}
