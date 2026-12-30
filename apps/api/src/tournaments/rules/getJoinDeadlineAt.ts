import type { TournamentRules } from "@aegis/shared/tournaments/index";

type Params = { rules: TournamentRules; now: number };

export function getJoinDeadlineAt({ rules, now }: Params): number | null {
  const { joinGraceMs } = rules.attendance;
  return joinGraceMs === null ? null : now + joinGraceMs;
}
