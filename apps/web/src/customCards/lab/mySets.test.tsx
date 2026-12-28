// @vitest-environment jsdom
import type { CustomDeck } from "@aegis/shared/customCards/CustomDeckContracts";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MySetsScreen } from "@/customCards/lab/MySetsScreen";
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

const openMine = (signedIn = true) =>
  renderLabScreen({ signedIn, renderScreen: (props) => <MySetsScreen {...props} /> });

async function openCreateSet() {
  fireEvent.click(await screen.findByRole("button", { name: "Create set" }));
  return within(screen.getByRole("dialog", { name: "New set" }));
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("my sets", () => {
  it("creates a set with a suggested prefix and opens its workspace", async () => {
    const created: unknown[] = [];
    stubLabFetch({
      ...emptyLab,
      "POST /account/custom-sets": ({ body }) => {
        created.push(body);
        return createOwnSet({ setId: "NEW22222" });
      },
    });
    const { navigate } = openMine();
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
    openMine();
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
    openMine();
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
    openMine();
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
    const { navigate } = openMine();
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
    openMine();
    expect(await screen.findByText("Could not load your added sets")).toBeTruthy();
    expect(screen.getByText("Create your first set")).toBeTruthy();
    expect(screen.getByText(/No custom decks yet/)).toBeTruthy();
  });

  it("asks a visitor to sign in without loading anything", () => {
    const requests = stubLabFetch(emptyLab);
    const { onSignIn } = openMine(false);
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(onSignIn).toHaveBeenCalledOnce();
    expect(requests).toEqual([]);
  });
});
