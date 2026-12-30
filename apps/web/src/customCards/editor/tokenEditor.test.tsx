import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { openCardEditor } from "@/customCards/editor/testkit/openCardEditor";
import { stubCardEditorBrowser } from "@/customCards/editor/testkit/stubCardEditorBrowser";
import { createOwnSet } from "@/customCards/lab/testkit/createOwnSet";

beforeEach(stubCardEditorBrowser);
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("saves a Token without the facts that only a deck card has", async () => {
  const set = createOwnSet();
  Object.assign(set.cards[0]!.facts, { inheritedEffectText: "＜Blocker＞", maxCountInDeck: 50 });
  const { savedCards } = openCardEditor({ set, cardNumber: 1 });
  fireEvent.click(await screen.findByRole("switch", { name: /^Token/ }));
  expect(screen.queryByLabelText("Play cost")).toBeNull();
  expect(screen.queryByLabelText("Inherited effect")).toBeNull();
  expect(screen.queryByRole("button", { name: "Edit Inherited effect" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Save card" }));
  await screen.findByText("Saved");
  const { facts } = savedCards[0]!;
  expect(facts).toMatchObject({ name: "Blipmon", isToken: true, dp: 5_000 });
  for (const field of ["level", "playCost", "inheritedEffectText", "maxCountInDeck"]) {
    expect(facts).not.toHaveProperty(field);
  }
});
