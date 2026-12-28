import { SanctionDuration } from "#shared/moderation/SanctionDuration";

type SanctionDurationEntry = (typeof SanctionDuration)[keyof typeof SanctionDuration];

export function getSanctionDurationEntry(value: unknown): SanctionDurationEntry | undefined {
  return Object.values(SanctionDuration).find((duration) => duration.value === value);
}
