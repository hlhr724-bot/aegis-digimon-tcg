import { getCardDefinition } from "@aegis/shared/cards/registry";
import { describe, expect, it } from "vitest";
import { runtimeCompiledCard } from "#api/engine/effects/interpreter";
import { setupEngine, type PermanentSpec } from "#api/engine/testkit/harness";
import "#api/cards/index";

const cardId = "BD05-01";
const wizardHost = "BT6-074";
const otherHost = "BT1-019";
const tamer = "BT1-085";

async function getHostDpGain(host: string, others: PermanentSpec[] = [], turnSeat: 0 | 1 = 0) {
  const s = setupEngine({
    0: { battleArea: [{ card: host, as: "host", under: [cardId] }, ...others] },
    1: { battleArea: [otherHost] },
  });
  s.state.turnSeat = turnSeat;
  await s.ready();
  return s.perm("host").currentDP - s.perm("host").baseDP;
}

describe("BD05-01 Kapurimon", () => {
  it("matches the printed card", () => {
    expect(getCardDefinition(cardId)).toMatchObject({
      nameEn: "Kapurimon",
      colors: ["Purple"],
      kinds: ["DigiEgg"],
      level: 2,
      types: ["Lesser"],
      inheritedEffectText:
        "[Your Turn] While you have no other Digimon in play, this Digimon with the [Wizard] trait gets +2000 DP.",
    });
    expect(runtimeCompiledCard(cardId)).toMatchObject({ coverage: "full", residual: [] });
  });

  it("gives +2000 DP to a lone [Wizard] host, ignoring Tamers and opposing Digimon", async () => {
    expect(await getHostDpGain(wizardHost, [{ card: tamer }])).toBe(2000);
  });

  it("gives nothing while you have another Digimon", async () => {
    expect(await getHostDpGain(wizardHost, [{ card: otherHost }])).toBe(0);
  });

  it("gives nothing to a host without the [Wizard] trait", async () => {
    expect(await getHostDpGain(otherHost)).toBe(0);
  });

  it("gives nothing during the opponent's turn", async () => {
    expect(await getHostDpGain(wizardHost, [], 1)).toBe(0);
  });
});
