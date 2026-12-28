import { AccountApiError } from "@/account/client";
import type { TranslationKey } from "@/i18n/translationTypes";

const ERROR_KEYS: Readonly<Record<string, TranslationKey>> = {
  account_silenced: "moderation.silenced",
  comment_not_allowed: "community.comments.notAllowed",
  limit_reached: "community.comments.limitReached",
  too_many_requests: "community.comments.tooMany",
};

export function getCommentErrorKey(failure: unknown): TranslationKey {
  const code = failure instanceof AccountApiError ? failure.code : undefined;
  return ERROR_KEYS[code ?? ""] ?? "community.comments.error";
}
