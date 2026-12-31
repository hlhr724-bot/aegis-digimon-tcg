import type { ClauseScript } from "#api/customCards/suggestion/ClauseScript";
import { findEvidenceGaps } from "#api/customCards/suggestion/findEvidenceGaps";
import { reviewedEvidenceGaps } from "#api/customCards/suggestion/reviewedEvidenceGaps";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";

type Params = { found: Pick<ClauseScript, "piece" | "cardIds">; text: string; reminders: ReadonlySet<string> };

export function readsWholeClause({ found: { piece, cardIds }, text, reminders }: Params): boolean {
  const { effects, digivolutionRequirement, ...otherRules } = piece;
  if (Object.keys(otherRules).length > 0) {
    return true;
  }
  const reviewed = new Set(cardIds.flatMap((cardId) => reviewedEvidenceGaps[cardId] ?? []).map(getGapKind));
  const parts: ScriptPiece[] = [
    ...effects.map((effect) => ({ effects: [effect] })),
    ...(digivolutionRequirement ? [{ effects: [], digivolutionRequirement }] : []),
  ];
  const [first = [], ...others] = parts.map((part) => findEvidenceGaps({ text, piece: part, reminders }).unread);
  return first.every((gap) => reviewed.has(getGapKind(gap)) || others.some((unread) => !unread.includes(gap)));
}

function getGapKind(gap: string): string {
  return gap.split(" ")[0] ?? gap;
}
