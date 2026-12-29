import type { Action } from "@aegis/shared/effects/ir/actions/action";
import type { Filter } from "@aegis/shared/effects/ir/filters/filter";
import { normalizeSentencePart } from "#api/customCards/suggestion/normalizeSentencePart";
import type { PartWording } from "#api/customCards/suggestion/readPartWordings";
import { SentencePart } from "#api/customCards/suggestion/SentencePart";

type Params = PartWording & { part: SentencePart };

const reduced = /^this digimon may digivolve into a \{cards\} from (trash|hand) with the cost reduced by #$/;

export function readPrintedEvolution({ template, values, phrases, part }: Params): Action | undefined {
  const [cost] = values;
  if (typeof cost !== "number" || values.length !== 1 || phrases.length !== 1 || !phrases[0]) {
    return undefined;
  }
  const text = normalizeSentencePart(template);
  const filter: Filter = JSON.parse(phrases[0]);
  if (filter.kind?.length !== 1 || filter.kind[0] !== "Digimon") {
    return undefined;
  }
  const target = { filter: { isSelfRef: true }, count: 1, isSelf: true };
  const into = { ...filter, controllerDefault: "mine" as const };
  const source = reduced.exec(text)?.[1];
  if (
    (part === SentencePart.ACTION.value || part === SentencePart.PAID_CHOICE.value) &&
    (source === "trash" || source === "hand")
  ) {
    return { kind: "Digivolve", target, into, payCost: true, from: [source], reduceCost: cost, optional: true };
  }
  return undefined;
}
