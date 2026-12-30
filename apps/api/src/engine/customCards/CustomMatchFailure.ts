import type { CustomMatchFailureReason } from "#api/engine/customCards/CustomMatchFailureReason";

export interface CustomMatchFailure {
  reason: CustomMatchFailureReason;
  cardId?: string;
  message: string;
}
