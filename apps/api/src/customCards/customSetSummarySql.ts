import { customBuildSummaryColumns } from "#api/customCards/customBuildSummaryColumns";

export const customSetSummarySql = `SELECT s.account_id, s.set_code, s.name, s.description, s.cover_image_hash, s.icon_image_hash,
    s.last_played_at, s.visibility, s.listing_requested_at, s.moderation_state, s.allows_copies,
    s.updated_at, a.display_name AS author_name,
    b.colors, ${customBuildSummaryColumns}
  FROM custom_sets s
  JOIN accounts a ON a.id=s.account_id
  JOIN custom_set_builds b ON b.set_id=s.id AND b.build=s.published_build`;
