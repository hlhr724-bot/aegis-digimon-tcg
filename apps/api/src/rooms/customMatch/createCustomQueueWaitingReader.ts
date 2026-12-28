import { matchMaker } from "colyseus";
import type { CustomQueueWaitingResponse } from "@aegis/shared/customCards/CustomSetContracts";
import { parseCustomBuildReference } from "@aegis/shared/customCards/parseCustomBuildReference";
import { ROOM_TYPE_CUSTOM } from "@aegis/shared/protocol/messages";

type Listing = {
  locked?: boolean;
  private?: boolean;
  clients?: number;
  metadata?: { customBuild?: unknown };
};
type Params = { now?: () => number };

const CACHE_MILLISECONDS = 5_000;

export function createCustomQueueWaitingReader({
  now = Date.now,
}: Params = {}): () => Promise<CustomQueueWaitingResponse> {
  let cached: { expiresAt: number; response: Promise<CustomQueueWaitingResponse> } | undefined;
  return () => {
    if (cached && cached.expiresAt > now()) {
      return cached.response;
    }
    const response = readWaitingPlayers();
    cached = { expiresAt: now() + CACHE_MILLISECONDS, response };
    response.catch(() => {
      if (cached?.response === response) {
        cached = undefined;
      }
    });
    return response;
  };
}

async function readWaitingPlayers(): Promise<CustomQueueWaitingResponse> {
  if (matchMaker.driver === undefined) {
    return { sets: [] };
  }
  const listings = (await matchMaker.query({ name: ROOM_TYPE_CUSTOM })) as Listing[];
  const sets = new Map<string, CustomQueueWaitingResponse["sets"][number]>();
  for (const { locked, private: isPrivate, clients, metadata } of listings) {
    const build = parseCustomBuildReference(metadata?.customBuild);
    if (build === undefined || locked === true || isPrivate === true || clients !== 1) {
      continue;
    }
    const key = `${build.setId}:${build.build}`;
    sets.set(key, { ...build, waitingCount: (sets.get(key)?.waitingCount ?? 0) + 1 });
  }
  return { sets: [...sets.values()] };
}
