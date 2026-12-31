import { describe, expect, it, vi } from "vitest";
import { checkOfficialFormats } from "#api/customCards/formats/checkOfficialFormats";
import { listRejectedFormats } from "#api/customCards/formats/listRejectedFormats";
import { summarizeFormats } from "#api/customCards/formats/summarizeFormats";

vi.setConfig({ testTimeout: 120_000 });

describe("every printed text format of the official cards, fourth quarter", () => {
  it("gives a correct script for the official text and for two variations of it", async () => {
    const checks = await checkOfficialFormats({ part: 4, parts: 4 });
    const { formats, varied } = summarizeFormats(checks);
    expect(formats).toBeGreaterThan(1_500);
    expect(listRejectedFormats(checks)).toEqual([]);
    expect(varied / formats).toBeGreaterThanOrEqual(0.9);
  });
});
