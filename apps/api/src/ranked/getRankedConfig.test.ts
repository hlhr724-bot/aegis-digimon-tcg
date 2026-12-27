import { describe, expect, it } from "vitest";
import { getRankedConfig } from "#api/ranked/getRankedConfig";
import { getRankedSeason } from "#api/ranked/getRankedSeason";
import { getRankedSeasonBestOf } from "#api/ranked/getRankedSeasonBestOf";
import { getRankedSeasonFormats } from "#api/ranked/getRankedSeasonFormats";

const FIRST_SEASON_DATE = Date.UTC(2026, 10, 20);

describe("curated season formats", () => {
  it("allows only Standard in season one even if a legacy environment allowlist requests other formats", () => {
    expect(
      getRankedConfig({
        env: { AEGIS_RANKED_ENABLED: "true", AEGIS_RANKED_FORMATS: "standard,BT10,pauper,unlimited" },
        now: FIRST_SEASON_DATE,
      }),
    ).toEqual({ enabled: true, formats: ["standard"], bestOf: [1] });
    expect(getRankedSeason(FIRST_SEASON_DATE).formats).toEqual(["standard"]);
  });

  it("offers Standard and Pauper in season two", () => {
    const first = getRankedSeason(FIRST_SEASON_DATE);
    expect(getRankedSeason(first.endsAt).id).toBe(2);
    expect(getRankedConfig({ env: { AEGIS_RANKED_ENABLED: "true" }, now: first.endsAt })).toEqual({
      enabled: true,
      formats: ["standard", "pauper"],
      bestOf: [1, 3],
    });
    expect(getRankedSeasonFormats({ seasonId: 2 })).toEqual(["standard", "pauper"]);
  });

  it("keeps unconfigured seasons closed instead of inheriting the previous season's formats", () => {
    const second = getRankedSeason(getRankedSeason(FIRST_SEASON_DATE).endsAt);
    expect(getRankedConfig({ env: { AEGIS_RANKED_ENABLED: "true" }, now: second.endsAt })).toEqual({
      enabled: true,
      formats: [],
      bestOf: [1, 3],
    });
    expect(getRankedSeasonFormats({ seasonId: 3 })).toEqual([]);
  });

  it("keeps the queue closed before the first season starts", () => {
    const first = getRankedSeason(FIRST_SEASON_DATE);
    expect(getRankedConfig({ env: { AEGIS_RANKED_ENABLED: "true" }, now: first.startsAt - 1 })).toEqual({
      enabled: true,
      formats: [],
      bestOf: [1],
    });
    expect(getRankedConfig({ env: { AEGIS_RANKED_ENABLED: "true" }, now: first.startsAt }).formats).toEqual([
      "standard",
    ]);
  });

  it("keeps the rollout switch and protects the season definition from caller mutation", () => {
    const formats = getRankedSeasonFormats({ seasonId: 1 });
    formats.push("BT10");
    expect(getRankedSeasonFormats({ seasonId: 1 })).toEqual(["standard"]);
    expect(getRankedConfig({ env: {}, now: FIRST_SEASON_DATE }).enabled).toBe(false);
  });
});

describe("season best-of rule", () => {
  it("offers best of one only in season one and adds best of three from season two on", () => {
    const first = getRankedSeason(FIRST_SEASON_DATE);
    expect(first.bestOf).toEqual([1]);
    expect(getRankedSeason(first.endsAt - 1).bestOf).toEqual([1]);
    expect(getRankedSeason(first.endsAt).bestOf).toEqual([1, 3]);
    expect(getRankedSeasonBestOf({ seasonId: 7 })).toEqual([1, 3]);
  });

  it("protects the season rule from caller mutation", () => {
    getRankedSeasonBestOf({ seasonId: 1 }).push(3);
    expect(getRankedSeasonBestOf({ seasonId: 1 })).toEqual([1]);
  });
});
