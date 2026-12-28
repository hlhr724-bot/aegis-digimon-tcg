import { expect, it } from "vitest";
import { buildCustomCardPath } from "#shared/customCards/buildCustomCardPath";
import { customCardRoutes } from "#shared/customCards/customCardRoutes";

it("keeps every route under a prefix that the production proxy passes", () => {
  const prefixes =
    /^\/(account\/custom-sets|account\/custom-decks|community\/custom-sets|account\/admin\/custom-sets)(\/|$)/;
  expect(Object.values(customCardRoutes).filter((route) => !prefixes.test(route.path))).toEqual([]);
});

it("fills and encodes path parameters", () => {
  expect(
    buildCustomCardPath({
      path: customCardRoutes.putShowcaseDeck.path,
      parameters: { setId: "K7M4Q2XP", deckId: "a/b" },
    }),
  ).toBe("/account/custom-sets/K7M4Q2XP/showcase-decks/a%2Fb");
});
