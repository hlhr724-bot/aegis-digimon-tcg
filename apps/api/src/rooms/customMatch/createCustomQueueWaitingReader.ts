import { matchMaker } from "colyseus";
import { CUSTOM_QUEUE_ANY } from "@aegis/shared/customCards/customQueueAny";
import type { CustomQueueWaitingResponse } from "@aegis/shared/customCards/CustomSetContracts";
import { parseCustomBuildReference } from "@aegis/shared/customCards/parseCustomBuildReference";
import { ROOM_TYPE_CUSTOM } from "@aegis/shared/protocol/messages";

type Listing = {
  locked?: boolean;
  private?: boolean;
  clients?: number;
  metadata?: { customQueue?: unknown };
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
    return { anyWaitingCount: 0, sets: [] };
  }
  const listings = (await matchMaker.query({ name: ROOM_TYPE_CUSTOM })) as Listing[];
  let anyWaitingCount = 0;
  const sets = new Map<string, CustomQueueWaitingResponse["sets"][number]>();
  for (const { locked, private: isPrivate, clients, metadata } of listings) {
    if (locked === true || isPrivate === true || clients !== 1) {
      continue;
    }
    if (metadata?.customQueue === CUSTOM_QUEUE_ANY) {
      anyWaitingCount += 1;
      continue;
    }
    const build = parseCustomBuildReference(metadata?.customQueue);
    if (build === undefined) {
      continue;
    }
    const key = `${build.setId}:${build.build}`;
    sets.set(key, { ...build, waitingCount: (sets.get(key)?.waitingCount ?? 0) + 1 });
  }
  return { anyWaitingCount, sets: [...sets.values()] };
}
