import type { CardTextClauseKind } from "#api/customCards/suggestion/CardTextClauseKind";

export interface CardTextClause {
  kind: CardTextClauseKind;
  text: string;
  labels: readonly string[];
}
