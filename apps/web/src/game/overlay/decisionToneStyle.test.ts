import { describe, expect, it } from "vitest";
import { decisionToneStyle } from "@/game/overlay/decisionToneStyle";
import { paletteFor } from "@/design/theme";

describe("decision tone", () => {
  it("takes the color of the card that asks the question", () => {
    expect(decisionToneStyle({ cardId: "ST1-07" })).toEqual({ "--decision-tone": paletteFor(["Red"]).base });
    expect(decisionToneStyle({ cardId: "ST2-06" })).toEqual({ "--decision-tone": paletteFor(["Blue"]).base });
  });

  it("leaves the default tone when no card asks", () => {
    expect(decisionToneStyle({})).toEqual({});
  });
});
