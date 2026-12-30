import type { HandEntry } from "@/game/piece/types";

type OrderHandCandidatesFirstParams = {
  entries: HandEntry[];
  candidateInstanceIds: readonly string[];
};

export function orderHandCandidatesFirst({
  entries,
  candidateInstanceIds,
}: OrderHandCandidatesFirstParams): HandEntry[] {
  const candidates = new Set(candidateInstanceIds);
  return [
    ...entries.filter((entry) => candidates.has(entry.instanceId)),
    ...entries.filter((entry) => !candidates.has(entry.instanceId)),
  ];
}
