import { CardColor } from "@aegis/shared/schema/enums";
import { expect, it } from "vitest";
import { getFactsBeforeCopy } from "@/customCards/editor/draft/getFactsBeforeCopy";
import { createOwnSet } from "@/customCards/lab/testkit/createOwnSet";

it("restores the facts that a copy replaced, but keeps what the author changed after it", () => {
  const before = { effectText: "Mine", optionName: "My Option", optionColors: undefined, linkDp: 2000 };
  const after = {
    effectText: "Copied",
    optionName: "Copied Option",
    optionColors: [CardColor.Blue],
    linkDp: undefined,
  };
  const facts = {
    ...createOwnSet().cards[0]!.facts,
    ...after,
    optionColors: [CardColor.Blue],
    optionName: "Changed later",
  };
  expect(getFactsBeforeCopy({ facts, before, after })).toStrictEqual({
    effectText: "Mine",
    optionColors: undefined,
    linkDp: 2000,
  });
});
