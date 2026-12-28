import { describe, expect, it } from "vitest";
import { advance } from "../testkit/advance.js";
import { setupEngine, settle } from "../testkit/harness.js";
import "../../cards/BT17/BT17-028.js";

const ANCIENT_GARURUMON = "BT17-028";
const TAMER = "BT17-081";
const HYBRID = "BT17-011";

async function deleteAncientGarurumon(trash: { card: string; as: string }[]) {
  const s = setupEngine(
    { 0: { battleArea: [{ card: ANCIENT_GARURUMON, as: "ancient" }], trash } },
    { autoAcceptOptional: true, autoSelectCards: true, declinePrompts: ["AncientGarurumon"] },
  );
  await s.ready();
  await advance(s.engine).verb.deletePermanent([s.perm("ancient").permanentId], "byEffect");
  await settle(
    () =>
      s.state.players[0]!.trash.some((card) => card.cardId === ANCIENT_GARURUMON) &&
      s.state.pendingDecision === undefined,
  );
  const returnPrompts = s.decisions.filter(({ req }) => req.kind === "optional");
  return { s, returnPrompts, handIds: s.state.players[0]!.hand.map((card) => card.cardId) };
}

describe("AncientGarurumon [On Deletion] returns its Tamer and Hybrid as one choice", () => {
  it("asks once and returns both the Tamer and the Hybrid Digimon", async () => {
    const { returnPrompts, handIds } = await deleteAncientGarurumon([
      { card: TAMER, as: "tamer" },
      { card: HYBRID, as: "hybrid" },
    ]);

    expect(returnPrompts).toHaveLength(1);
    expect(handIds).toEqual(expect.arrayContaining([TAMER, HYBRID]));
  });

  it("returns the only available card when the trash lacks the other one", async () => {
    const { returnPrompts, handIds } = await deleteAncientGarurumon([{ card: HYBRID, as: "hybrid" }]);

    expect(returnPrompts).toHaveLength(1);
    expect(handIds).toEqual([HYBRID]);
  });
});
