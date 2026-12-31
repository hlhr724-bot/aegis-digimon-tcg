import { FormatSupport } from "#api/customCards/formats/FormatCheck";
import type { FormatCheck } from "#api/customCards/formats/FormatCheck";

const rejected: ReadonlySet<FormatSupport> = new Set([FormatSupport.NONE.value, FormatSupport.OWN_TEXT.value]);

export function listRejectedFormats(checks: readonly FormatCheck[]): string[] {
  return checks.flatMap(({ support, cardIds: [cardId], text, variations }) => {
    const wrong = variations.find(({ isFaithful }) => !isFaithful);
    return rejected.has(support) || wrong ? [`${cardId} ${support}: ${wrong?.text ?? text}`] : [];
  });
}
