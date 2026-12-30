import type { CreateTournamentInput } from "@aegis/shared";
import { describe, expect, it } from "vitest";

import { validateCreateTournament, type TournamentValidationCode } from "./validation.js";

const CREATED_AT = Date.parse("2025-06-01T00:00:00Z");

function competitive(overrides: Partial<CreateTournamentInput> = {}): CreateTournamentInput {
  return {
    name: "Regional Qualifier",
    structure: "swiss",
    topCut: true,
    bestOf: 3,
    startsAt: CREATED_AT + 86_400_000,
    maxPlayers: 64,
    allowBots: false,
    banlist: { mode: "current" },
    ...overrides,
  };
}

function community(overrides: Partial<CreateTournamentInput> = {}): CreateTournamentInput {
  return competitive({
    name: "Community Cup",
    structure: "single_elimination",
    topCut: false,
    bestOf: 1,
    banlist: { mode: "none" },
    ...overrides,
  });
}

function codes(input: CreateTournamentInput): TournamentValidationCode[] {
  const result = validateCreateTournament(input, CREATED_AT);
  return result.ok ? [] : result.errors.map((error) => error.code);
}

describe("validateCreateTournament", () => {
  it("accepts the official competitive event and freezes its rules and banlist", () => {
    const result = validateCreateTournament(competitive(), CREATED_AT);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.rules.match.winsRequired).toBe(2);
    expect(result.value.banlistCards.length).toBeGreaterThan(0);
  });

  it("accepts a best-of-one single-elimination community event with bots and no banlist", () => {
    const result = validateCreateTournament(community({ allowBots: true }), CREATED_AT);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.banlistCards).toEqual([]);
    expect(result.value.rules.match.finalDurationMs).toBe(25 * 60_000);
  });

  it("accepts a Swiss community event with Top Cut and bots", () => {
    expect(codes(community({ structure: "swiss", topCut: true, allowBots: true }))).toEqual([]);
  });

  it("trims the name it hands back", () => {
    const result = validateCreateTournament(competitive({ name: "  Spaced Cup  " }), CREATED_AT);
    expect(result.ok && result.value.input.name).toBe("Spaced Cup");
  });

  it("rejects Top Cut on a single-elimination event, which is already a bracket", () => {
    expect(codes(community({ topCut: true }))).toContain("top_cut_requires_swiss");
  });

  it("accepts bots in either match format", () => {
    expect(codes(competitive({ allowBots: true }))).toEqual([]);
  });

  it("accepts an unrestricted banlist", () => {
    expect(codes(competitive({ banlist: { mode: "none" } }))).toEqual([]);
  });

  it("accepts both best-of formats", () => {
    expect(codes(competitive({ bestOf: 1 }))).toEqual([]);
    expect(codes(community({ bestOf: 3 }))).toEqual([]);
  });

  it("rejects an as_of_set banlist naming a set with no release date", () => {
    expect(codes(competitive({ banlist: { mode: "as_of_set", setId: "BT999" } }))).toEqual(["banlist_set_unknown"]);
    expect(codes(competitive({ banlist: { mode: "as_of_set", setId: "BT7" } }))).toEqual([]);
  });

  it("rejects an unknown banlist mode", () => {
    const input = competitive({ banlist: { mode: "whenever" } as never });
    expect(codes(input)).toEqual(["banlist_mode_unknown"]);
  });

  it("rejects an out-of-range field size and a name that is too short or too long", () => {
    expect(codes(competitive({ maxPlayers: 1 }))).toEqual(["max_players_out_of_range"]);
    expect(codes(competitive({ maxPlayers: 2048 }))).toEqual(["max_players_out_of_range"]);
    expect(codes(competitive({ maxPlayers: 8.5 }))).toEqual(["max_players_out_of_range"]);
    expect(codes(competitive({ name: "GG" }))).toEqual(["name_too_short"]);
    expect(codes(competitive({ name: "x".repeat(81) }))).toEqual(["name_too_long"]);
  });

  it("rejects a start time that is not a usable instant", () => {
    expect(codes(competitive({ startsAt: Number.NaN }))).toEqual(["starts_at_invalid"]);
    expect(codes(competitive({ startsAt: 0 }))).toEqual(["starts_at_invalid"]);
  });

  it("rejects a start time well in the past but tolerates clock drift around 'now'", () => {
    expect(codes(competitive({ startsAt: CREATED_AT - 3_600_000 }))).toEqual(["starts_at_in_past"]);
    expect(codes(competitive({ startsAt: CREATED_AT - 60_000 }))).toEqual([]);
    expect(codes(competitive({ startsAt: CREATED_AT }))).toEqual([]);
  });

  it("normalizes an as_of_set spelling into the frozen policy", () => {
    const result = validateCreateTournament(
      competitive({ banlist: { mode: "as_of_set", setId: " bt7 " } }),
      CREATED_AT,
    );
    expect(result.ok && result.value.input.banlist).toEqual({ mode: "as_of_set", setId: "BT7" });
  });

  it("reports every independent failure at once rather than stopping at the first", () => {
    expect(codes(competitive({ name: "x", maxPlayers: 0, allowBots: true }))).toEqual(
      expect.arrayContaining(["name_too_short", "max_players_out_of_range"]),
    );
  });

  it.each([
    { joinMinutes: undefined, attendance: { joinGraceMs: 300_000, gameLossAtMs: 300_000, matchLossAtMs: 600_000 } },
    { joinMinutes: 30, attendance: { joinGraceMs: 1_800_000, gameLossAtMs: 1_800_000, matchLossAtMs: 2_100_000 } },
    { joinMinutes: null, attendance: { joinGraceMs: null, gameLossAtMs: 300_000, matchLossAtMs: 600_000 } },
  ])("freezes a join limit of $joinMinutes minutes", ({ joinMinutes, attendance }) => {
    const clocks = { roundMinutes: 45, eliminationMinutes: 55, finalMinutes: null, overtimeMinutes: 5, joinMinutes };
    const result = validateCreateTournament(competitive({ clocks }), CREATED_AT);
    expect(result.ok && result.value.rules.attendance).toEqual(attendance);
  });

  it.each([0, 241, 1.5])("rejects a join limit of %s minutes", (joinMinutes) => {
    const clocks = { roundMinutes: 45, eliminationMinutes: 55, finalMinutes: null, overtimeMinutes: 5, joinMinutes };
    expect(codes(competitive({ clocks }))).toEqual(["clock_settings_invalid"]);
  });

  it("names the offending field on every rejection", () => {
    const result = validateCreateTournament(competitive({ bestOf: 2 as never }), CREATED_AT);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors[0]).toEqual({ code: "best_of_invalid", field: "bestOf" });
  });

  it("freezes a different banlist for as_of_set than for current", () => {
    const asOfSet = validateCreateTournament(competitive({ banlist: { mode: "as_of_set", setId: "BT7" } }), CREATED_AT);
    const current = validateCreateTournament(competitive(), CREATED_AT);
    expect(asOfSet.ok && current.ok).toBe(true);
    if (!asOfSet.ok || !current.ok) return;
    expect(asOfSet.value.banlistCards.length).toBeLessThan(current.value.banlistCards.length);
  });
});

describe("validateCreateTournament organizer program settings", () => {
  it("freezes the Swiss default tiebreakers and automatic sizes for a new Swiss event", () => {
    const result = validateCreateTournament(competitive(), CREATED_AT);
    if (!result.ok) throw new Error("expected a valid event");
    expect(result.value.rules.standings.tiebreakers).toEqual([
      "opponent_match_win_rate",
      "game_win_rate",
      "opponent_opponent_match_win_rate",
      "judge_random_draw",
    ]);
    expect(result.value.rules.program).toEqual({ rounds: null, topCutSize: null });
  });

  it("freezes the round robin default tiebreakers", () => {
    const result = validateCreateTournament(competitive({ structure: "round_robin" }), CREATED_AT);
    if (!result.ok) throw new Error("expected a valid event");
    expect(result.value.rules.standings.tiebreakers).toEqual([
      "match_wins",
      "head_to_head",
      "game_win_rate",
      "judge_random_draw",
    ]);
  });

  it("keeps the organizer's tiebreaker order, Top Cut size and round count", () => {
    const result = validateCreateTournament(
      competitive({ tiebreakers: ["game_difference", "opponent_points"], topCutSize: 4, rounds: 6 }),
      CREATED_AT,
    );
    if (!result.ok) throw new Error("expected a valid event");
    expect(result.value.rules.standings.tiebreakers).toEqual([
      "game_difference",
      "opponent_points",
      "judge_random_draw",
    ]);
    expect(result.value.rules.program).toEqual({ rounds: 6, topCutSize: 4 });
  });

  it("refuses tiebreakers the structure does not offer, repeats and empty lists", () => {
    expect(codes(competitive({ structure: "round_robin", tiebreakers: ["opponent_match_win_rate"] }))).toContain(
      "tiebreakers_invalid",
    );
    expect(codes(competitive({ tiebreakers: ["head_to_head", "head_to_head"] }))).toContain("tiebreakers_invalid");
    expect(codes(competitive({ tiebreakers: [] }))).toContain("tiebreakers_invalid");
    expect(codes(community({ tiebreakers: ["head_to_head"] }))).toContain("tiebreakers_invalid");
  });

  it("refuses a Top Cut size without a Top Cut or outside the offered sizes", () => {
    expect(codes(competitive({ topCut: false, topCutSize: 4 }))).toContain("top_cut_size_invalid");
    expect(codes(competitive({ topCutSize: 6 }))).toContain("top_cut_size_invalid");
  });

  it("refuses a round count outside Swiss or above the limit", () => {
    expect(codes(competitive({ structure: "round_robin", rounds: 3 }))).toContain("rounds_invalid");
    expect(codes(competitive({ rounds: 11 }))).toContain("rounds_invalid");
    expect(codes(competitive({ rounds: 0 }))).toContain("rounds_invalid");
  });
});

describe("validateCreateTournament points", () => {
  it("freezes the organizer's points per win, draw and loss, with a bye worth a win", () => {
    const result = validateCreateTournament(competitive({ points: { win: 2, draw: 1, loss: 0 } }), CREATED_AT);
    if (!result.ok) throw new Error("expected a valid event");
    expect(result.value.rules.standings).toMatchObject({ winPoints: 2, drawPoints: 1, lossPoints: 0, byePoints: 2 });
  });

  it("keeps 3/1/0 when the organizer leaves points on Auto", () => {
    const result = validateCreateTournament(competitive(), CREATED_AT);
    if (!result.ok) throw new Error("expected a valid event");
    expect(result.value.rules.standings).toMatchObject({ winPoints: 3, drawPoints: 1, lossPoints: 0, byePoints: 3 });
  });

  it("refuses points where a win is not worth more than a draw, or values out of range", () => {
    expect(codes(competitive({ points: { win: 1, draw: 1, loss: 0 } }))).toContain("points_invalid");
    expect(codes(competitive({ points: { win: 3, draw: 0, loss: 1 } }))).toContain("points_invalid");
    expect(codes(competitive({ points: { win: 11, draw: 1, loss: 0 } }))).toContain("points_invalid");
    expect(codes(community({ points: { win: 3, draw: 1, loss: 0 } }))).toContain("points_invalid");
  });
});

describe("Alysion tournaments", () => {
  it("requires the Alysion banlist exactly for the Alysion format", () => {
    expect(codes(competitive({ format: "alysion", banlist: { mode: "alysion" } }))).not.toContain(
      "banlist_mode_unknown",
    );
    expect(codes(competitive({ format: "alysion", banlist: { mode: "current" } }))).toContain("banlist_mode_unknown");
    expect(codes(competitive({ banlist: { mode: "alysion" } }))).toContain("banlist_mode_unknown");
  });
});
