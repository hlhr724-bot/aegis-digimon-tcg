import type { DeckFormat } from "@aegis/shared/deckFormat";
import type { PublicReplayPage } from "@aegis/shared/replays/PublicReplay";
import { request } from "@/account/client";

export type PublicReplayRequest = {
  limit: number;
  cursor?: string;
  format?: DeckFormat;
  archetype?: string;
};

export function fetchPublicReplays({
  limit,
  cursor,
  format,
  archetype,
}: PublicReplayRequest): Promise<PublicReplayPage> {
  const query = new URLSearchParams({
    limit: String(limit),
    ...(cursor ? { cursor } : {}),
    ...(format ? { format } : {}),
    ...(archetype ? { archetype } : {}),
  });
  return request<PublicReplayPage>(`/replays/public?${query}`);
}
