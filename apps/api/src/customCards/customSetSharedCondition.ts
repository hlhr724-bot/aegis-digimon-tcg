export const customSetSharedCondition =
  "s.deleted_at IS NULL AND s.moderation_state='ok' AND s.visibility<>'draft' AND s.published_build IS NOT NULL";
