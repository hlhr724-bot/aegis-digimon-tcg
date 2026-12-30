import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import type { OwnCustomSet, UpdateCustomSetRequest } from "@aegis/shared/customCards/CustomSetContracts";
import { CardKind } from "@aegis/shared/schema/enums";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { SetWorkspaceScreen } from "@/customCards/lab/SetWorkspaceScreen";
import { createBuildSummary } from "@/customCards/lab/testkit/createBuildSummary";
import { createOwnSet } from "@/customCards/lab/testkit/createOwnSet";
import { refuseRequest } from "@/customCards/lab/testkit/refuseRequest";
import { renderLabScreen } from "@/customCards/lab/testkit/renderLabScreen";
import { stubLabFetch } from "@/customCards/lab/testkit/stubLabFetch";
import { leaveGuard } from "@/customCards/editor/leave/leaveGuard";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";

const setId = "K7M4Q2XP";
const SET = `/account/custom-sets/${setId}`;
const BUILDS = `POST ${SET}/builds`;
const LISTING = `${SET}/listing`;

type Handlers = Parameters<typeof stubLabFetch>[0];

function openWorkspace(initial: Partial<OwnCustomSet>, createHandlers: (server: { set: OwnCustomSet }) => Handlers) {
  const server = { set: createOwnSet(initial) };
  const requests = stubLabFetch({ [`GET ${SET}`]: () => server.set, ...createHandlers(server) });
  const { navigate } = renderLabScreen({
    signedIn: true,
    renderScreen: (props) => (
      <SetWorkspaceScreen setId={setId} {...props} navigate={(route) => leaveGuard.run(() => props.navigate(route))} />
    ),
  });
  return { navigate, requests };
}

async function openDialog(button: string) {
  fireEvent.click((await screen.findAllByRole("button", { name: button }))[0]!);
  return within(screen.getByRole("dialog"));
}

const isDisabled = (element: HTMLElement) => (element as HTMLButtonElement).disabled;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("set workspace", () => {
  it("deletes a card only after confirmation and keeps focus in the workspace", async () => {
    const { requests } = openWorkspace({}, (server) => ({
      [`DELETE ${SET}/cards/1`]: ({ body }) => {
        expect(body).toEqual({ expectedUpdatedAt: server.set.cards[0]!.updatedAt });
        server.set = createOwnSet({ cards: server.set.cards.slice(1) });
        return undefined;
      },
    }));
    const keep = await openDialog("Delete Blipmon");
    fireEvent.click(keep.getByRole("button", { name: "Keep card" }));
    expect(requests).not.toContain(`DELETE ${SET}/cards/1`);
    const dialog = await openDialog("Delete Blipmon");
    fireEvent.click(dialog.getByRole("button", { name: "Delete card" }));
    expect(await screen.findByText("Deleted Blipmon")).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.queryByRole("button", { name: "Edit Blipmon" })).toBeNull();
    expect(screen.getByRole("button", { name: "Edit Buoymon" })).toBeTruthy();
    expect(document.activeElement?.className).toBe("cc-workspace-panel");
  });

  it("finds a Dual Card by the name and text of its Option side", async () => {
    const [blipmon, buoymon] = createOwnSet().cards;
    const optionSide = {
      optionName: "Signal Flood",
      optionEffectText: "[Main] Gain 2 memory.",
      optionColors: blipmon!.facts.colors,
    };
    openWorkspace({ cards: [{ ...blipmon!, facts: { ...blipmon!.facts, ...optionSide } }, buoymon!] }, () => ({}));
    const search = await screen.findByLabelText("Search set cards");
    for (const value of ["signal flood", "gain 2"]) {
      fireEvent.change(search, { target: { value } });
      expect(screen.getByRole("button", { name: "Edit Blipmon" })).toBeTruthy();
      expect(screen.queryByRole("button", { name: "Edit Buoymon" })).toBeNull();
    }
  });

  it("counts cards without a level apart from Tamers", async () => {
    const [blipmon, buoymon] = createOwnSet().cards;
    const changeFacts = (card: typeof blipmon, facts: Partial<CustomCardFacts>) => ({
      ...card!,
      facts: { ...card!.facts, level: undefined, ...facts },
    });
    openWorkspace(
      { cards: [changeFacts(blipmon, {}), changeFacts(buoymon, { kind: CardKind.Tamer, dp: undefined })] },
      () => ({}),
    );
    const label = await screen.findByText("No level");
    expect(label.nextElementSibling?.textContent).toBe("1");
  });

  it("does not publish while the set has blockers and links to each fix", async () => {
    const { navigate, requests } = openWorkspace(
      { publishBlockers: [{ code: "script_invalid", cardNumber: 2 }] },
      () => ({}),
    );
    const dialog = await openDialog("Publish v4");
    expect(isDisabled(dialog.getByRole("button", { name: "Next" }))).toBe(true);
    expect(dialog.getByText("Script has problems")).toBeTruthy();
    fireEvent.click(dialog.getByRole("link", { name: /^Fix: Buoymon/ }));
    expect(navigate).toHaveBeenCalledWith(customCardsRoutes.editCard({ setId, cardNumber: 2 }));
    expect(requests).not.toContain(BUILDS);
  });

  it("publishes a version with notes and offers the link", async () => {
    vi.stubGlobal(
      "navigator",
      Object.assign(window.navigator, { clipboard: { writeText: vi.fn<Clipboard["writeText"]>() } }),
    );
    const published: unknown[] = [];
    openWorkspace({}, (server) => ({
      [BUILDS]: ({ body }) => {
        published.push(body);
        const build = createBuildSummary({ build: 4, version: 4, createdAt: server.set.updatedAt + 1 });
        server.set = { ...server.set, latestBuild: build, builds: [build, ...server.set.builds] };
        return { ok: true, build };
      },
    }));
    const dialog = await openDialog("Publish v4");
    fireEvent.click(dialog.getByRole("button", { name: "Next" }));
    const notes = dialog.getByLabelText("Version notes");
    expect(document.activeElement).toBe(notes);
    fireEvent.change(notes, { target: { value: " New art " } });
    fireEvent.click(dialog.getByRole("button", { name: "Publish v4" }));
    expect(await dialog.findByText("v4 published")).toBeTruthy();
    expect(published).toEqual([{ kind: "published", notes: "New art", expectedUpdatedAt: createOwnSet().updatedAt }]);
    expect(dialog.getByLabelText<HTMLInputElement>("Set link").value).toMatch(/\/community\/custom\/sets\/K7M4Q2XP$/);
    expect(dialog.getByRole("button", { name: "Copy link" })).toBeTruthy();
    fireEvent.click(dialog.getByRole("button", { name: "Back to set" }));
    expect(screen.getByText("No changes since v4")).toBeTruthy();
  });

  it("returns to the check when the server finds a blocker, and keeps the notes after an error", async () => {
    let isBroken = true;
    openWorkspace({}, () => ({
      [BUILDS]: () =>
        isBroken
          ? refuseRequest("invalid_request")
          : { ok: false, blockers: [{ code: "face_missing", cardNumber: 1 }] },
    }));
    const dialog = await openDialog("Publish v4");
    fireEvent.click(dialog.getByRole("button", { name: "Next" }));
    fireEvent.change(dialog.getByLabelText("Version notes"), { target: { value: "New art" } });
    fireEvent.click(dialog.getByRole("button", { name: "Publish v4" }));
    expect(await dialog.findByText(/Some details are not valid/)).toBeTruthy();
    expect(dialog.getByLabelText<HTMLTextAreaElement>("Version notes").value).toBe("New art");
    isBroken = false;
    fireEvent.click(dialog.getByRole("button", { name: "Publish v4" }));
    expect(await dialog.findByText(/Card image is missing/)).toBeTruthy();
    expect(isDisabled(dialog.getByRole("button", { name: "Next" }))).toBe(true);
  });

  it("shows a set that changed in another tab again before it publishes it", async () => {
    const published: unknown[] = [];
    openWorkspace({}, (server) => ({
      [BUILDS]: ({ body }) => {
        published.push(body);
        if (published.length === 1) {
          const build = createBuildSummary({ build: 4, version: 4, createdAt: server.set.updatedAt + 1 });
          server.set = { ...server.set, latestBuild: build, updatedAt: build.createdAt + 1 };
          return refuseRequest("set_changed");
        }
        return { ok: true, build: createBuildSummary({ build: 5, version: 5, createdAt: server.set.updatedAt }) };
      },
    }));
    const { updatedAt } = createOwnSet();
    const dialog = await openDialog("Publish v4");
    fireEvent.click(dialog.getByRole("button", { name: "Next" }));
    fireEvent.change(dialog.getByLabelText("Version notes"), { target: { value: "New art" } });
    fireEvent.click(dialog.getByRole("button", { name: "Publish v4" }));
    const message = await dialog.findByText(/^The set changed after you opened this/);
    expect(message.closest("[tabindex]")).toBe(document.activeElement);
    expect(dialog.getByText("All checks passed")).toBeTruthy();
    expect(screen.getByRole("dialog", { name: "Publish v5" })).toBeTruthy();
    fireEvent.click(dialog.getByRole("button", { name: "Next" }));
    expect(dialog.queryByText(/^The set changed after you opened this/)).toBeNull();
    expect(dialog.getByLabelText<HTMLTextAreaElement>("Version notes").value).toBe("New art");
    fireEvent.click(dialog.getByRole("button", { name: "Publish v5" }));
    expect(await dialog.findByText("v5 published")).toBeTruthy();
    expect(published).toEqual([
      { kind: "published", notes: "New art", expectedUpdatedAt: updatedAt },
      { kind: "published", notes: "New art", expectedUpdatedAt: updatedAt + 2 },
    ]);
  });

  it("shows only that nothing is left to publish when another tab published the changes", async () => {
    openWorkspace({}, (server) => ({
      [BUILDS]: () => {
        const build = createBuildSummary({ build: 4, version: 4, createdAt: server.set.updatedAt + 1 });
        server.set = { ...server.set, latestBuild: build, updatedAt: build.createdAt };
        return refuseRequest("set_changed");
      },
    }));
    const dialog = await openDialog("Publish v4");
    fireEvent.click(dialog.getByRole("button", { name: "Next" }));
    fireEvent.click(dialog.getByRole("button", { name: "Publish v4" }));
    const message = await dialog.findByText(/^Nothing changed since v4/);
    expect(document.activeElement).toBe(message);
    expect(dialog.queryByText(/^The set changed after you opened this/)).toBeNull();
    expect(isDisabled(dialog.getByRole("button", { name: "Next" }))).toBe(true);
  });

  it("stops at a failed reload of a changed set until the author loads the current one", async () => {
    let isOffline = false;
    openWorkspace({}, (server) => ({
      [`GET ${SET}`]: () => {
        if (isOffline) {
          throw new TypeError("Failed to fetch");
        }
        return server.set;
      },
      [BUILDS]: () => {
        isOffline = true;
        server.set = { ...server.set, updatedAt: server.set.updatedAt + 1 };
        return refuseRequest("set_changed");
      },
    }));
    const dialog = await openDialog("Publish v4");
    fireEvent.click(dialog.getByRole("button", { name: "Next" }));
    fireEvent.change(dialog.getByLabelText("Version notes"), { target: { value: "New art" } });
    fireEvent.click(dialog.getByRole("button", { name: "Publish v4" }));
    const failure = await dialog.findByText("Could not load the latest changes.");
    expect(failure.closest("[tabindex]")).toBe(document.activeElement);
    expect(dialog.queryByText("All checks passed")).toBeNull();
    expect(isDisabled(dialog.getByRole("button", { name: "Next" }))).toBe(true);
    isOffline = false;
    fireEvent.click(dialog.getByRole("button", { name: "Try again" }));
    const message = await dialog.findByText(/^The set changed after you opened this/);
    expect(message.closest("[tabindex]")).toBe(document.activeElement);
    expect(dialog.getByText("All checks passed")).toBeTruthy();
    fireEvent.click(dialog.getByRole("button", { name: "Next" }));
    expect(dialog.getByLabelText<HTMLTextAreaElement>("Version notes").value).toBe("New art");
  });

  it("does not publish a version without changes", async () => {
    openWorkspace({ updatedAt: 0 }, () => ({}));
    const dialog = await openDialog("Publish v4");
    expect(dialog.getByText(/Nothing changed since v3/)).toBeTruthy();
    expect(isDisabled(dialog.getByRole("button", { name: "Next" }))).toBe(true);
  });

  it("tests a private build against the bot and lists what stops the test", async () => {
    let hasBlockers = true;
    const { navigate } = openWorkspace({}, () => ({
      [BUILDS]: ({ body }) => {
        expect(body).toEqual({ kind: "preview", notes: "" });
        return hasBlockers
          ? { ok: false, blockers: [{ code: "script_invalid", cardNumber: 1 }] }
          : { ok: true, build: createBuildSummary({ build: 4, version: null, kind: "preview" }) };
      },
    }));
    fireEvent.click(await screen.findByRole("button", { name: "Test with the bot" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Fix these before you test" }));
    expect(dialog.getByText("Script has problems")).toBeTruthy();
    fireEvent.click(dialog.getByRole("button", { name: "Close" }));
    hasBlockers = false;
    fireEvent.click(screen.getByRole("button", { name: "Test with the bot" }));
    await waitFor(() =>
      expect(navigate).toHaveBeenCalledWith(
        customCardsRoutes.play({ setId, build: 4, mode: CustomPlayMode.BOT.value }),
      ),
    );
  });

  it("switches between Draft and Unlisted", async () => {
    openWorkspace({}, (server) => ({
      [`PATCH ${SET}`]: ({ body }) => {
        server.set = { ...server.set, ...(body as Pick<Required<UpdateCustomSetRequest>, "visibility">) };
        return server.set;
      },
    }));
    const dialog = await openDialog("Share");
    fireEvent.click(dialog.getByRole("radio", { name: /^Draft/ }));
    expect(await dialog.findByText(/Choose Unlisted to share its link/)).toBeTruthy();
    expect(dialog.queryByLabelText("Set link")).toBeNull();
    expect(dialog.getByText(/Change the visibility to Unlisted to ask/)).toBeTruthy();
    fireEvent.click(dialog.getByRole("radio", { name: /^Unlisted/ }));
    expect(await dialog.findByLabelText("Set link")).toBeTruthy();
  });

  it("lets the author allow and stop copies of the set", async () => {
    openWorkspace({}, (server) => ({
      [`PATCH ${SET}`]: ({ body }) => {
        server.set = { ...server.set, ...(body as Pick<Required<UpdateCustomSetRequest>, "allowsCopies">) };
        return server.set;
      },
    }));
    const dialog = await openDialog("Share");
    const getPermission = () =>
      dialog.getByRole<HTMLInputElement>("checkbox", { name: /^Let other players copy this set/ });
    expect(getPermission().checked).toBe(false);
    for (const isAllowed of [true, false]) {
      fireEvent.click(getPermission());
      await waitFor(() => expect(getPermission().checked).toBe(isAllowed));
    }
  });

  it("uses the art of a chosen card as the set icon and can go back to the symbol", async () => {
    openWorkspace({}, (server) => ({
      [`PATCH ${SET}`]: ({ body }) => {
        server.set = { ...server.set, ...(body as Pick<Required<UpdateCustomSetRequest>, "iconImageHash">) };
        return server.set;
      },
    }));
    const getHeaderIcon = () => document.querySelector(".cc-workspace-header .cc-set-glyph img");
    fireEvent.click(await screen.findByRole("button", { name: "About" }));
    expect(getHeaderIcon()).toBeNull();
    fireEvent.click((await openDialog("Choose icon")).getByRole("button", { name: "Use Blipmon as icon" }));
    await waitFor(() => expect(getHeaderIcon()?.getAttribute("src")).toMatch(/\/images\/a{64}$/));
    fireEvent.click((await openDialog("Choose icon")).getByRole("button", { name: "Use the pixel symbol" }));
    await waitFor(() => expect(getHeaderIcon()).toBeNull());
    expect(document.querySelector(".cc-workspace-header .cc-set-glyph svg")).toBeTruthy();
  });

  it("requests a listing after the author confirms the art, and withdraws it", async () => {
    openWorkspace({ listing: { status: "rejected", note: "Real logo" } }, (server) => ({
      [`PUT ${LISTING}`]: () => {
        server.set = { ...server.set, listing: { status: "pending", note: null } };
        return server.set.listing;
      },
      [`DELETE ${LISTING}`]: () => {
        server.set = { ...server.set, listing: { status: "none", note: null } };
        return server.set.listing;
      },
    }));
    const dialog = await openDialog("Share");
    expect(dialog.getByText("Staff note: Real logo")).toBeTruthy();
    fireEvent.click(dialog.getByRole("button", { name: "Ask again" }));
    const send = dialog.getByRole("button", { name: "Send for review" });
    expect(isDisabled(send)).toBe(true);
    fireEvent.click(dialog.getByRole("checkbox", { name: /I made this art/ }));
    fireEvent.click(send);
    fireEvent.click(await dialog.findByRole("button", { name: "Withdraw request" }));
    expect(await dialog.findByRole("button", { name: "Ask to list set" })).toBeTruthy();
  });

  it("shows the staff note on a blocked set and removes publishing and sharing", async () => {
    openWorkspace({ moderation: { state: "blocked", note: "Real logo" } }, () => ({}));
    expect(await screen.findByText("Staff note: Real logo")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Publish/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Share" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Test with the bot" })).toBeNull();
  });

  it("asks before it drops unsaved set details and can save them first", async () => {
    const stage = document.createElement("div");
    stage.id = "aegis-stage";
    document.body.append(stage);
    onTestFinished(() => stage.remove());
    const updates: unknown[] = [];
    const { navigate } = openWorkspace({}, (server) => ({
      [`PATCH ${SET}`]: ({ body }) => {
        updates.push(body);
        server.set = { ...server.set, name: "Harbor" };
        return server.set;
      },
    }));
    fireEvent.click(await screen.findByRole("button", { name: "About" }));
    fireEvent.change(screen.getByLabelText("Set name"), { target: { value: "Harbor" } });
    fireEvent.click(screen.getByRole("button", { name: /^Cards/ }));
    fireEvent.click(screen.getByRole("link", { name: "Card Lab" }));
    expect(navigate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Keep editing" }));
    fireEvent.click(screen.getByRole("link", { name: "Card Lab" }));
    fireEvent.click(screen.getByRole("button", { name: "Save and leave" }));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith(customCardsRoutes.cardLab()));
    expect(updates).toEqual([expect.objectContaining({ name: "Harbor" })]);
  });

  it("deletes the set and returns to my sets", async () => {
    const { navigate } = openWorkspace({}, () => ({ [`DELETE ${SET}`]: () => undefined }));
    fireEvent.click(await screen.findByRole("button", { name: "About" }));
    fireEvent.change(screen.getByLabelText("Set name"), { target: { value: "Harbor" } });
    const dialog = await openDialog("Delete set");
    fireEvent.click(dialog.getByRole("button", { name: "Delete set" }));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith(customCardsRoutes.cardLab()));
  });

  it("explains a set the account does not own", async () => {
    openWorkspace({}, () => ({ [`GET ${SET}`]: () => refuseRequest("set_not_found") }));
    expect(await screen.findByText("You cannot edit this set")).toBeTruthy();
  });
});
