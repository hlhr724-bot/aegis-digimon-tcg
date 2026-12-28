import type { ChatRefusalReason } from "#shared/chat/ChatRefusalReason";
import type { AccountSanction } from "#shared/moderation/AccountSanction";

export const CHAT_REFUSAL_CHANNEL = "chatRefusal";

export type ChatRefusal =
  | { reason: typeof ChatRefusalReason.SIGN_IN_REQUIRED.value }
  | { reason: typeof ChatRefusalReason.SILENCED.value; sanction: AccountSanction };
