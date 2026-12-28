import { describe, expect, it } from "vitest";
import { validateCustomScript } from "#shared/customCards/script/validateCustomScript";

const draw = { kind: "Draw", controller: "mine", amount: 1 };
const customTrait = [{ tokens: ["Cinder Court"], match: "trait" }];
const actionPath = ["effects", 0, "actions", 0];

const watch = (event: string, sourceFilter: object) => ({ kind: "SubTrigger", event, sourceFilter, actions: [draw] });
const restrictPlay = (filter: object) => ({
  kind: "RestrictPlay",
  seat: "opponent",
  filter,
  mode: "play",
  duration: "untilOpponentTurnEnd",
});
const drawForEach = (scaling: object) => ({ ...draw, scaling: { per: 1, ...scaling } });
const validate = (action: object, effect: object = {}) =>
  validateCustomScript({ effects: [{ trigger: "AllTurns", actions: [action], ...effect }] });

const refusalAt = (path: (string | number)[]) => ({
  isValid: false,
  problems: [{ code: "not_available_for_custom_cards", path }],
});

describe("custom triggers that cannot tell which card moved", () => {
  it.each([
    "whenHandTrashed",
    "whenTrashedFromDeck",
    "onDiscardLibrary",
    "whenCardTrashedFromSecurity",
    "whenSecurityRemoved",
    "whenDigimonReturnsToHand",
    "whenHatch",
  ])("refuses a trait on %s and allows its owner", (event) => {
    expect(validate(watch(event, { controller: "mine", nameOrTrait: customTrait }))).toMatchObject(
      refusalAt(actionPath),
    );
    expect(validate(watch(event, { controller: "mine" }))).toMatchObject({ isValid: true });
  });

  it.each(["whenTrashedFromHand", "onDigivolutionCardReturnToDeckBottom"])(
    "allows a trait on %s and refuses a card kind",
    (event) => {
      expect(validate(watch(event, { nameOrTrait: customTrait }))).toMatchObject({ isValid: true });
      expect(validate(watch(event, { kind: ["Option"] }))).toMatchObject(refusalAt(actionPath));
    },
  );

  it("allows only the Digimon kind on a return to the hand", () => {
    const event = "whenDigimonReturnsToHand";
    expect(validate(watch(event, { controller: "any", kind: ["Digimon"] }))).toMatchObject({ isValid: true });
    expect(validate(watch(event, { controller: "any", kind: ["Tamer"] }))).toMatchObject(refusalAt(actionPath));
  });

  it("allows a trait on an event that reads the card", () => {
    expect(validate(watch("whenOptionPlayed", { nameOrTrait: customTrait }))).toMatchObject({ isValid: true });
  });
});

describe("custom counts that the rules engine never sets", () => {
  it.each(["youHave", "opponentDigimon", "linkCount"])("refuses to repeat for %s without a filter", (countSource) => {
    const repeat = { kind: "RepeatPerCount", countSource, action: draw };
    expect(validate(repeat)).toMatchObject(refusalAt(actionPath));
    expect(validate({ ...repeat, countFilter: { controller: "mine" } })).toMatchObject({ isValid: true });
    expect(
      validate({ ...repeat, countScaling: { per: 2, unit: "cards", filter: { controller: "mine" } } }),
    ).toMatchObject({ isValid: true });
  });

  it("refuses to scale by a built-in count", () => {
    expect(validate(drawForEach({ unit: "namedCount", countSource: "youHave" }))).toMatchObject(
      refusalAt([...actionPath, "scaling"]),
    );
  });

  it.each([
    ["colors", "hand", "trash"],
    ["distinctNames", "trash", "battleArea"],
  ])("refuses to count %s in the %s and allows the %s", (unit, refusedZone, allowedZone) => {
    const count = (zone: string) => validate(drawForEach({ unit, filter: { controller: "mine", zone } }));
    expect(count(refusedZone)).toMatchObject(refusalAt([...actionPath, "scaling"]));
    expect(count(allowedZone)).toMatchObject({ isValid: true });
    expect(validate(drawForEach({ unit, filter: { controller: "mine" } }))).toMatchObject({ isValid: true });
  });
});

describe("custom effects that the rules engine reads only in part", () => {
  it.each(["StartOfYourTurn", "StartOfYourMainPhase", "AllTurns"])("refuses a hand effect at %s", (trigger) => {
    expect(validate(draw, { trigger, isFromHand: true })).toMatchObject(refusalAt(["effects", 0]));
  });

  it.each(["Main", "Counter"])("allows a hand effect at %s", (trigger) => {
    expect(validate(draw, { trigger, isFromHand: true })).toMatchObject({ isValid: true });
  });

  it.each(["OnDeletion", "OnPlay", "WhenAttacking"])("refuses a trash effect at %s", (trigger) => {
    expect(validate(draw, { trigger, isFromTrash: true })).toMatchObject(refusalAt(["effects", 0]));
  });

  it.each(["Main", "YourTurn", "AllTurns", "EndOfYourTurn"])("allows a trash effect at %s", (trigger) => {
    expect(validate(draw, { trigger, isFromTrash: true })).toMatchObject({ isValid: true });
  });

  it("refuses a play restriction on a trait and allows one on kind and DP", () => {
    expect(validate(restrictPlay({ kind: ["Digimon"], nameOrTrait: customTrait }))).toMatchObject(
      refusalAt(actionPath),
    );
    expect(validate(restrictPlay({ kind: ["Digimon"], dpAtMost: 4000 }))).toMatchObject({ isValid: true });
  });
});
