import type { TimingGroup } from "#api/customCards/suggestion/TimingGroup";

type Params = { group: TimingGroup; body: string };

export function getBodyKey({ group, body }: Params): string {
  return `${group}:${body.replaceAll(">.", ">")}`;
}
