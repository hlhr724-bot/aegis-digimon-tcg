import { normalizeSentencePart } from "#api/customCards/suggestion/normalizeSentencePart";
import type { SentencePart } from "#api/customCards/suggestion/SentencePart";

type Params = { part: SentencePart; template: string };

export function getSentencePartKey({ part, template }: Params): string {
  return `${part}:${normalizeSentencePart(template)}`;
}
