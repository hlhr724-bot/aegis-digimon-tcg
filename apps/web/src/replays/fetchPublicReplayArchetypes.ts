import type { DeckFormat } from "@aegis/shared/deckFormat";
import type { PublicReplayArchetypes } from "@aegis/shared/replays/PublicReplay";
import { request } from "@/account/client";

export async function fetchPublicReplayArchetypes(format: DeckFormat | undefined): Promise<string[]> {
  const query = format ? `?${new URLSearchParams({ format })}` : "";
  return (await request<PublicReplayArchetypes>(`/replays/public/archetypes${query}`)).archetypes;
}
