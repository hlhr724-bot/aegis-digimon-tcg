import { findEvidenceGaps } from "#api/customCards/suggestion/findEvidenceGaps";

type Params = Parameters<typeof findEvidenceGaps>[0];

export function hasPieceEvidence(params: Params): boolean {
  const { unread, unprinted } = findEvidenceGaps(params);
  return unread.length === 0 && unprinted.length === 0;
}
