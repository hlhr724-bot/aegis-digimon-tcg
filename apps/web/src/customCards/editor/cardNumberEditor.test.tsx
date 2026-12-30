import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openCardEditor } from "@/customCards/editor/testkit/openCardEditor";
import { stubCardEditorBrowser } from "@/customCards/editor/testkit/stubCardEditorBrowser";
import { createOwnSet } from "@/customCards/lab/testkit/createOwnSet";

const PUT_CARD = "PUT /account/custom-sets/K7M4Q2XP/cards";
const clickSave = () => fireEvent.click(screen.getByRole("button", { name: "Save card" }));

async function typeCardNumber(value: string) {
  fireEvent.change(await screen.findByLabelText("Card number"), { target: { value } });
}

beforeEach(stubCardEditorBrowser);
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("choosing the number of a card", () => {
  it("moves a saved card to the typed number, then keeps saving it there", async () => {
    const { requests, savedCards } = openCardEditor({ set: createOwnSet(), cardNumber: 1, savedNumber: 27 });
    await typeCardNumber("27");
    clickSave();
    await screen.findByText("Saved");
    fireEvent.change(screen.getByLabelText("Card name"), { target: { value: "Blipmon Alpha" } });
    clickSave();
    await vi.waitFor(() => expect(savedCards).toHaveLength(2));
    expect(savedCards.map(({ previousCardNumber }) => previousCardNumber)).toEqual([1, undefined]);
    expect(requests.filter((request) => request.startsWith("PUT"))).toEqual([`${PUT_CARD}/27`, `${PUT_CARD}/27`]);
  });

  it("creates a card with the typed number", async () => {
    const { savedCards } = openCardEditor({ set: createOwnSet(), savedNumber: 40 });
    fireEvent.change(await screen.findByLabelText("Card name"), { target: { value: "Fortymon" } });
    await typeCardNumber("40");
    clickSave();
    await screen.findByText("Saved");
    expect(savedCards).toMatchObject([{ facts: { name: "Fortymon" } }]);
    expect(savedCards[0]).not.toHaveProperty("previousCardNumber");
  });

  it.each([
    { owner: "another card", number: "2" },
    { owner: "a deleted card", number: "9" },
  ])("does not send a number that $owner used", async ({ number }) => {
    const { requests } = openCardEditor({ set: createOwnSet({ retiredCardNumbers: [9] }), cardNumber: 1 });
    await typeCardNumber(number);
    expect(screen.getByRole("alert").textContent).toContain("Another card uses this number");
    clickSave();
    expect(requests.some((request) => request.startsWith("PUT"))).toBe(false);
  });
});
