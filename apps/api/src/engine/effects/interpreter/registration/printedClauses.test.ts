import { describe, expect, it } from "vitest";
import { compiled as ulforce } from "../../../../cards/EX13/EX13-023.js";
import { compiled as rina } from "../../../../cards/BT11/BT11-112.js";
import { compiled as artiomon } from "../../../../cards/BT27/BT27-067.js";
import "../../../../cards/AD1/AD1-008.js";
import { registeredCompiledCards } from "../compiledCards.js";
import { withPrintedClauses } from "./printedClauses.js";

const gallantmon = registeredCompiledCards.get("AD1-008")!;

describe("withPrintedClauses", () => {
  it("gives each of UlforceVeedramon's [When Digivolving] effects its own printed clause", () => {
    const filled = withPrintedClauses("EX13-023", ulforce);
    const descriptions = filled.effects
      .filter((effect) => effect.trigger === "WhenDigivolving")
      .map((effect) => effect.description);
    expect(descriptions).toEqual([
      "[On Play] [When Digivolving] [When Attacking] [Once Per Turn] 1 of your Digimon may change orientation.",
      "[On Play] [When Digivolving] You may return all of your opponent's Digimon with the fewest digivolution cards to the bottom of the deck.",
    ]);
  });

  it("gives Rina's watchers the printed clause they implement", () => {
    const filled = withPrintedClauses("BT11-112", rina);
    const watcherClauses = filled.effects.flatMap((effect) =>
      (effect.actions ?? []).flatMap((action) => (action.kind === "SubTrigger" ? [action.printedClause] : [])),
    );
    expect(watcherClauses).toEqual([
      "[All Turns] When one of your Digimon with [Veedramon] in its name becomes suspended, by suspending this Tamer, activate 1 of that Digimon's [When Digivolving] effects.",
      "[Your Turn][Once Per Turn] When one of your blue Digimon becomes unsuspended, gain 1 memory.",
    ]);
  });

  it("gives effects no raw fragment tells apart the printed clauses in order", () => {
    const descriptions = withPrintedClauses("AD1-008", gallantmon)
      .effects.filter((effect) => effect.trigger === "WhenDigivolving")
      .map((effect) => effect.description);
    expect(descriptions).toEqual([
      "[When Digivolving] Delete up to 10000 DP total worth of your opponent's Digimon. Then, this Digimon may attack.",
      "[When Digivolving] [When Attacking] [Once Per Turn] Delete 1 of your opponent's lowest DP Digimon.",
    ]);
  });

  it("gives both watchers of Artiomon's second [All Turns] clause that clause", () => {
    const watcherClauses = withPrintedClauses("BT27-067", artiomon).effects.flatMap((effect) =>
      (effect.actions ?? []).flatMap((action) => (action.kind === "SubTrigger" ? [action.printedClause] : [])),
    );
    const clause =
      "[All Turns] [Once Per Turn] When attack targets change or effects trash cards from under your Tamers, you may activate 1 [Main] effect on this card's Option side.";
    expect(watcherClauses).toEqual([clause, clause]);
  });

  it("leaves a group alone when an authored clause is out of printed order", () => {
    const whenDigivolving = gallantmon.effects.filter((effect) => effect.trigger === "WhenDigivolving");
    const swapped = {
      ...gallantmon,
      effects: [
        ...gallantmon.effects.filter((effect) => effect.trigger !== "WhenDigivolving"),
        {
          ...whenDigivolving[0]!,
          description:
            "[When Digivolving] [When Attacking] [Once Per Turn] Delete 1 of your opponent's lowest DP Digimon.",
        },
        whenDigivolving[1]!,
      ],
    };
    const filled = withPrintedClauses("AD1-008", swapped).effects.filter(
      (effect) => effect.trigger === "WhenDigivolving",
    );
    expect(filled[1]!.description).toBeUndefined();
  });

  it("keeps an authored description", () => {
    const authored = {
      ...rina,
      effects: [{ ...rina.effects[0]!, description: "authored" }],
    };
    expect(withPrintedClauses("BT11-112", authored).effects[0]!.description).toBe("authored");
  });
});

describe("withPrintedClauses on a card with a synthesized second [Main]", () => {
  it("leaves BT17-096's ＜Delay＞ body without the printed [Main] clause", async () => {
    const { compiled } = await import("../../../../cards/BT17/BT17-096.js");
    const mains = withPrintedClauses("BT17-096", compiled).effects.filter((effect) => effect.trigger === "Main");
    const delayBody = mains.find((effect) => (effect.keywords ?? []).some((keyword) => keyword.keyword === "Delay"));
    expect(delayBody?.description).toBeUndefined();
  });
});
