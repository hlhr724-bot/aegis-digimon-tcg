import { describe, expect, it } from "vitest";
import keywords from "@/i18n/cardKeywords.zh.json";
import { zhCN } from "@/i18n/zh-CN";

describe("Simplified Chinese game terminology", () => {
  it("distinguishes drawing cards from a drawn match in both game modes", () => {
    expect(zhCN["manual.drawResult"]).toBe("平局");
    expect(zhCN["game.phase.Draw"]).toBe("抽牌阶段");
    expect(zhCN["game.phase.Main"]).toBe("主要阶段");
    for (const phase of ["Active", "Draw", "Breeding", "Main", "End"] as const) {
      expect(zhCN[`manual.combat.phase.${phase}`]).toBe(zhCN[`game.phase.${phase}`]);
    }
  });

  it("uses printed keywords for manual markers, combat choices and the effect editor", () => {
    expect(zhCN["manual.marker.blocker"]).toBe(keywords.Blocker);
    expect(zhCN["manual.marker.retaliation"]).toBe(keywords.Retaliation);
    expect(zhCN["overlay.confirmAlliance"]).toContain(keywords.Alliance);
    expect(zhCN["overlay.vortexAttack"]).toContain(keywords.Vortex);
    expect(zhCN).toMatchObject({
      "customCards.readback.value.keyword.BlastDigivolve": keywords.BlastDigivolve,
      "customCards.readback.actionName.DnaDigivolve": zhCN["overlay.confirmDna"],
    });
  });
});
