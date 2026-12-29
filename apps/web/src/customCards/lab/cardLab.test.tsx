// @vitest-environment jsdom
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import type { CustomDeck } from "@aegis/shared/customCards/CustomDeckContracts";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CardLabScreen } from "@/customCards/lab/CardLabScreen";
import { createBuildSummary } from "@/customCards/lab/testkit/createBuildSummary";
import { createOwnSet } from "@/customCards/lab/testkit/createOwnSet";
import { createSetSummary } from "@/customCards/lab/testkit/createSetSummary";
import { refuseRequest } from "@/customCards/lab/testkit/refuseRequest";
import { renderLabScreen } from "@/customCards/lab/testkit/renderLabScreen";
import { stubLabFetch } from "@/customCards/lab/testkit/stubLabFetch";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";

const SETS = "GET /account/custom-sets";
const LIBRARY = "GET /account/custom-sets/library";
const DECKS = "GET /account/custom-decks";

const emptyLab = {
  [SETS]: () => ({ sets: [] }),
  [LIBRARY]: () => ({ sets: [] }),
  [DECKS]: () => ({ decks: [] }),
};

const openLab = (signedIn = true) =>
  renderLabScreen({ signedIn, renderScreen: (props) => <CardLabScreen {...props} /> });

async function openCreateSet() {
  fireEvent.click(await screen.findByRole("button", { name: "Create set" }));
  return within(screen.getByRole("dialog", { name: "New set" }));
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Card Lab", () => {
  it("opens the card editor, set workspace and community directly from the lab", async () => {
    const draft = createOwnSet({ visibility: "draft", latestBuild: null, builds: [] });
    stubLabFetch({ ...emptyLab, [SETS]: () => ({ sets: [draft] }) });
    const { navigate } = openLab();
    expect(screen.getByRole("heading", { level: 1, name: "Card Lab" })).toBeTruthy();
    expect((await screen.findByText("Sets used")).parentElement?.textContent).toContain("1 / 3");
    expect(screen.getByRole("button", { name: "Create set" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Edit set: Tidebreak Relay" }));
    expect(navigate).toHaveBeenCalledWith(customCardsRoutes.setWorkspace(draft));
    fireEvent.click(screen.getByRole("button", { name: "Add card: Tidebreak Relay" }));
    expect(navigate).toHaveBeenCalledWith(customCardsRoutes.newCard(draft));
    expect(await screen.findByText(/Publish a set or add one/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Build deck" })).toBeNull();
    const back = screen.getByRole("link", { name: "Browse sets" });
    expect(back.getAttribute("href")).toBe("/community/custom");
    fireEvent.click(back);
    expect(navigate).toHaveBeenCalledWith(customCardsRoutes.browseSets());
  });

  it("starts a deck directly when only one set is playable and respects the card limit", async () => {
    const set = createOwnSet({ cardCount: customCardLimits.cardsPerSet });
    const blocked = createOwnSet({
      setId: "BLCK2222",
      name: "Blocked Set",
      moderation: { state: "blocked", note: null },
    });
    stubLabFetch({ ...emptyLab, [SETS]: () => ({ sets: [set, blocked] }) });
    const { navigate } = openLab();
    fireEvent.click(await screen.findByRole("button", { name: "Build deck" }));
    expect(navigate).toHaveBeenCalledWith(customCardsRoutes.newDeck(set));
    expect(screen.queryByRole("button", { name: /^Add card/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Open set: Blocked Set" })).toBeTruthy();
  });

  it("offers a choice of owned and community sets for a new deck", async () => {
    const set = createSetSummary({ setId: "KLN7E9RA", name: "Kiln and Ember" });
    stubLabFetch({
      ...emptyLab,
      [SETS]: () => ({ sets: [createOwnSet()] }),
      [LIBRARY]: () => ({ sets: [{ set, addedBuild: set.latestBuild, addedAt: 0 }] }),
    });
    const { navigate } = openLab();
    fireEvent.click(await screen.findByRole("button", { name: "Build deck" }));
    const choices = within(screen.getByRole("dialog", { name: "Build deck" }));
    expect(choices.getByRole("link", { name: /Tidebreak Relay/ })).toBeTruthy();
    fireEvent.click(choices.getByRole("link", { name: /Kiln and Ember/ }));
    expect(navigate).toHaveBeenCalledWith(customCardsRoutes.newDeck(set));
  });

  it("creates a set with a suggested prefix and opens its workspace", async () => {
    const created: unknown[] = [];
    stubLabFetch({
      ...emptyLab,
      "POST /account/custom-sets": ({ body }) => {
        created.push(body);
        return createOwnSet({ setId: "NEW22222" });
      },
    });
    const { navigate } = openLab();
    const dialog = await openCreateSet();
    fireEvent.change(dialog.getByLabelText("Set name"), { target: { value: "Hollow Signal" } });
    const code = dialog.getByLabelText<HTMLInputElement>("Card number prefix").value;
    expect(code).toMatch(/^[A-Z]{2,4}$/);
    fireEvent.submit(dialog.getByLabelText("Set name").closest("form")!);
    await waitFor(() => expect(navigate).toHaveBeenCalledWith(customCardsRoutes.setWorkspace({ setId: "NEW22222" })));
    expect(created).toEqual([{ name: "Hollow Signal", setCode: code, description: "" }]);
  });

  it("points at the missing name, an official prefix and a refused name", async () => {
    const requests = stubLabFetch({
      ...emptyLab,
      "POST /account/custom-sets": () => refuseRequest("name_not_allowed"),
    });
    openLab();
    const dialog = await openCreateSet();
    const name = dialog.getByLabelText("Set name");
    const code = dialog.getByLabelText("Card number prefix");
    const form = name.closest("form")!;
    fireEvent.submit(form);
    expect(dialog.getByText("Enter a set name.")).toBeTruthy();
    expect(document.activeElement).toBe(name);
    fireEvent.change(name, { target: { value: "Hollow Signal" } });
    fireEvent.change(code, { target: { value: "BT" } });
    fireEvent.submit(form);
    expect(dialog.getByText(/Official cards use this prefix/)).toBeTruthy();
    expect(requests).not.toContain("POST /account/custom-sets");
    fireEvent.change(code, { target: { value: "HSG" } });
    fireEvent.submit(form);
    expect(await dialog.findByText(/has a word that is not allowed/)).toBeTruthy();
  });

  it("stops at the set limit", async () => {
    stubLabFetch({
      ...emptyLab,
      [SETS]: () => ({
        sets: ["K7M4Q2XP", "DRFT2222", "DRFT3333"].map((setId) => createOwnSet({ setId, name: setId })),
      }),
    });
    openLab();
    expect(await screen.findByText(/You used all 3 set slots/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Create set/ })).toBeNull();
  });

  it("shows the status of each set", async () => {
    stubLabFetch({
      ...emptyLab,
      [SETS]: () => ({
        sets: [
          createOwnSet(),
          createOwnSet({ setId: "BLCK2222", name: "Blocked Set", moderation: { state: "blocked", note: "Real logo" } }),
          createOwnSet({ setId: "DRFT2222", name: "First Draft", visibility: "draft", latestBuild: null, builds: [] }),
        ],
      }),
    });
    openLab();
    const getCard = (name: string) => within(screen.getByRole("link", { name }).closest("article")!);
    await screen.findByRole("link", { name: "Tidebreak Relay" });
    expect(getCard("Tidebreak Relay").getByText("Edited since v3")).toBeTruthy();
    expect(getCard("Blocked Set").getByText("Staff note: Real logo")).toBeTruthy();
    expect(getCard("Blocked Set").queryByRole("button", { name: "Copy link" })).toBeNull();
    expect(getCard("First Draft").getByText("Not published")).toBeTruthy();
  });

  it("updates an added set and deletes a custom deck", async () => {
    const kiln = createSetSummary({ setId: "KLN7E9RA", name: "Kiln and Ember" });
    let addedBuild = createBuildSummary({ setId: kiln.setId, build: 2, version: 2 });
    let decks: CustomDeck[] = [
      { deckId: "a1", setId: kiln.setId, name: "Kiln test", mainDeck: [], eggDeck: [], updatedAt: 0 },
    ];
    stubLabFetch({
      ...emptyLab,
      [LIBRARY]: () => ({ sets: [{ set: kiln, addedBuild, addedAt: 0 }] }),
      [DECKS]: () => ({ decks }),
      "PUT /account/custom-sets/library/KLN7E9RA": () => {
        addedBuild = kiln.latestBuild;
        return {};
      },
      "DELETE /account/custom-decks/a1": () => {
        decks = [];
        return undefined;
      },
    });
    const { navigate } = openLab();
    fireEvent.click(await screen.findByRole("button", { name: "Update to v3" }));
    expect(await screen.findByText("Up to date")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Edit deck: Kiln test" }));
    expect(navigate).toHaveBeenCalledWith(customCardsRoutes.deck({ deckId: "a1" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete Kiln test" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete deck" }));
    expect(await screen.findByText(/No custom decks yet/)).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("keeps the other lists when one request fails", async () => {
    stubLabFetch({ ...emptyLab, [LIBRARY]: () => refuseRequest("not_available") });
    openLab();
    expect(await screen.findByText("Could not load your added sets")).toBeTruthy();
    expect(screen.getByText("Create your first set")).toBeTruthy();
    expect(screen.getByText(/No custom decks yet/)).toBeTruthy();
  });

  it("asks a visitor to sign in without loading anything", () => {
    const requests = stubLabFetch(emptyLab);
    const { onSignIn } = openLab(false);
    expect(screen.getByRole("heading", { level: 1, name: "Card Lab" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Browse sets" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(onSignIn).toHaveBeenCalledOnce();
    expect(requests).toEqual([]);
  });
});
