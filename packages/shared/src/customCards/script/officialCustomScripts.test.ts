import { describe, expect, it, vi } from "vitest";
import { getAuthorScript } from "#shared/customCards/script/getAuthorScript";
import { getOfficialCustomScript } from "#shared/customCards/script/getOfficialCustomScript";
import { validateCustomScript } from "#shared/customCards/script/validateCustomScript";
import { compiledEffects } from "#shared/effects/data";

vi.setConfig({ testTimeout: 120_000 });

describe("official card scripts", () => {
  it("validates every official script, apart from shapes that only named official cards may use", async ({
    annotate,
  }) => {
    const unexpected: string[] = [];
    const unavailable: string[] = [];
    for (const [cardId, compiled] of Object.entries(compiledEffects)) {
      const result = validateCustomScript(getAuthorScript(compiled));
      if (result.isValid) {
        if (JSON.stringify(getAuthorScript(result.script)) !== JSON.stringify(getAuthorScript(compiled))) {
          unexpected.push(`${cardId} was changed`);
        }
      } else if (result.problems.every(({ code }) => code === "not_available_for_custom_cards")) {
        unavailable.push(cardId);
      } else {
        unexpected.push(`${cardId} ${JSON.stringify(result.problems.slice(0, 2)).slice(0, 400)}`);
      }
    }
    expect(unexpected).toEqual([]);
    await annotate(`${unavailable.length} official scripts use shapes that are not available for custom cards.`);
    expect(unavailable).toContain("BT8-036");
    expect(unavailable.length / Object.keys(compiledEffects).length).toBeLessThan(0.03);
  });

  it("extracts the author script of every official card, with its hand-written requirements", () => {
    const rejected: string[] = [];
    for (const cardId of Object.keys(compiledEffects)) {
      const result = validateCustomScript(getOfficialCustomScript(cardId));
      if (!result.isValid && result.problems.some(({ code }) => code !== "not_available_for_custom_cards")) {
        rejected.push(cardId);
      }
    }
    expect(rejected).toEqual([]);
    expect(getOfficialCustomScript("BT24-040")).not.toHaveProperty("coverage");
    expect(getOfficialCustomScript("no-such-card")).toBeUndefined();
    expect(getOfficialCustomScript("__proto__")).toBeUndefined();
  });
});
