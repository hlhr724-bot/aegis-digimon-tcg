import { Zone } from "@aegis/shared";
import { describe, expect, it } from "vitest";
import "../cards/index.js";
import { advance } from "./testkit/advance.js";
import { setupEngine, settle } from "./testkit/harness.js";

describe("end-of-turn pending processing follows turn priority", () => {
  /** Seat 1's printed [End of Your Turn] effect, the other half of every simultaneous set here. */
  const turnPlayerSeat1 = {
    battleArea: [{ card: "EX9-033", as: "kaguyamon" }],
    trash: ["EX9-027"],
    security: ["BT1-009"],
    deck: Array(12).fill("BT1-011"),
  };

  // Site: `interpreter/actions/controlFlow.ts` `DelayedEffect`. BT17-025 Cerberusmon: Werewolf
  // Mode plays a level 3 from the trash on digivolution and arms "return it at the end of your
  // opponent's turn" — pending processing owned by seat 0 that lands in seat 1's turn end.
  it("resolves the turn player's effect before a DelayedEffect armed by the opponent", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT4-083", as: "cerberusmon" }],
          trash: [{ card: "BT1-029", as: "revived" }],
          hand: [{ card: "BT17-025", as: "werewolf" }],
          deck: Array(12).fill("BT1-010"),
        },
        1: turnPlayerSeat1,
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.memory = 1;
    await s.ready();
    const revivedId = s.inst("revived").instanceId;

    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: s.perm("cerberusmon").permanentId,
        instanceId: s.inst("werewolf").instanceId,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.players[0]!.battleArea.some(({ topCard }) => topCard?.instanceId === revivedId));

    s.state.turnSeat = 1;
    s.state.memory = 3;
    await advance(s.engine).runTurn(1);

    const turnPlayerEffectAt = s.events.findIndex(
      (event) => event.kind === "effectTriggered" && event.sourceCardId === "EX9-033",
    );
    const returnedAt = s.events.findIndex(
      (event) => event.kind === "cardsMoved" && event.to === Zone.Hand && event.instanceIds.includes(revivedId),
    );
    expect(s.decisions.some(({ req }) => req.kind === "orderTriggers")).toBe(false);
    expect(turnPlayerEffectAt).toBeGreaterThan(-1);
    expect(returnedAt).toBeGreaterThan(turnPlayerEffectAt);
  });
});
