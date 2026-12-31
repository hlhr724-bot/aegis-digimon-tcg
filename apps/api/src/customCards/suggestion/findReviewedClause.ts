import { normalizeClauseText } from "#api/customCards/suggestion/normalizeClauseText";

type Params<Reviewed> = { reviewed: readonly Reviewed[] | undefined; text: string };

export function findReviewedClause<Reviewed extends { start: string }>({
  reviewed = [],
  text,
}: Params<Reviewed>): Reviewed | undefined {
  const clause = normalizeClauseText(text);
  return reviewed.find(({ start }) => clause.startsWith(normalizeClauseText(start)));
}
