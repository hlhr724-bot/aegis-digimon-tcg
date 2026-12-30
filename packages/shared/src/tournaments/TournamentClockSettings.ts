export type TournamentClockSettings = {
  roundMinutes: number;
  eliminationMinutes: number;
  finalMinutes: number | null;
  overtimeMinutes: number;
  joinMinutes?: number | null;
};
