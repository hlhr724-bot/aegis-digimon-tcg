import type { CustomSetPage } from "@aegis/shared/customCards/CustomSetContracts";
import { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import { CardColor } from "@aegis/shared/schema/enums";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SetPageScreen } from "@/customCards/lab/SetPageScreen";
import { createBuildSummary } from "@/customCards/lab/testkit/createBuildSummary";
import { createOwnSet } from "@/customCards/lab/testkit/createOwnSet";
import { createSetSummary } from "@/customCards/lab/testkit/createSetSummary";
import { refuseRequest } from "@/customCards/lab/testkit/refuseRequest";
import { renderLabScreen } from "@/customCards/lab/testkit/renderLabScreen";
import { stubLabFetch } from "@/customCards/lab/testkit/stubLabFetch";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import { createCustomBuildPayload } from "@/customCards/testkit/createCustomBuildPayload";

const setId = "K7M4Q2XP";
const PAGE = `GET /community/custom-sets/${setId}`;
const BUILD = `GET /community/custom-sets/${setId}/builds/3`;
const LIBRARY = `/account/custom-sets/library/${setId}`;

const payload = createCustomBuildPayload({
  cards: [
    { cardNumber: 1, facts: { name: "Blipmon", effectText: "[On Play] Draw 1." } },
    { cardNumber: 2, isScripted: false, facts: { name: "Wreckmon", effectText: "[On Play] Draw 2." } },
  ],
});

const createPage = (overrides: Partial<CustomSetPage> = {}): CustomSetPage => ({
  ...createSetSummary(),
  visibility: "listed",
  isOwner: false,
  canCopy: false,
  libraryBuild: null,
  builds: [createBuildSummary({ notes: "Harbor Watch joins." }), createBuildSummary({ build: 2, version: 2 })],
  ...overrides,
});

const openSet = (signedIn: boolean) =>
  renderLabScreen({ signedIn, renderScreen: (props) => <SetPageScreen setId={setId} {...props} /> });

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("set page", () => {
  it("lets a visitor view cards and versions and play, and asks for sign in to change anything", async () => {
    const requests = stubLabFetch({ [PAGE]: () => createPage(), [BUILD]: () => payload });
    const { navigate } = openSet(false);
    await screen.findByRole("heading", { level: 1, name: "Tidebreak Relay" });
    expect(screen.getByText("No one has played this set yet")).toBeTruthy();
    fireEvent.click(await screen.findByRole("button", { name: "View Blipmon" }));
    expect(within(screen.getByRole("dialog")).getByText(/Draw 1/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.click(screen.getByRole("button", { name: /^Manual/ }));
    expect(screen.queryByRole("button", { name: "View Blipmon" })).toBeNull();
    expect(screen.getByRole("button", { name: "View Wreckmon" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Versions/ }));
    expect(screen.getByText("Harbor Watch joins.")).toBeTruthy();

    for (const name of ["Add set", "Build deck", "Report set"]) {
      fireEvent.click(screen.getByRole("button", { name }));
      expect(screen.getByRole("dialog", { name: "Sign in first" })).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "Close" }));
    }
    expect(navigate).not.toHaveBeenCalled();
    expect(requests).not.toContain(`PUT ${LIBRARY}`);
    fireEvent.click(screen.getByRole("link", { name: "Queue: Custom queue" }));
    expect(navigate).toHaveBeenCalledWith(customCardsRoutes.play({ setId, mode: CustomPlayMode.QUEUE.value }));
  });

  it("shows the Option name and text of a Dual Card", async () => {
    const dualSetId = "D4A2K7MQ";
    const dualPage = `/community/custom-sets/${dualSetId}`;
    const dualPayload = createCustomBuildPayload({
      setId: dualSetId,
      cards: [
        {
          cardNumber: 1,
          facts: {
            name: "Blipmon",
            effectText: "[When Digivolving] Draw 1.",
            optionName: "Signal Flood",
            optionEffectText: "[Main] Gain 2 memory.",
            optionColors: [CardColor.Blue],
          },
        },
      ],
    });
    stubLabFetch({
      [`GET ${dualPage}`]: () =>
        createPage({ ...createSetSummary({ setId: dualSetId }), builds: [createBuildSummary({ setId: dualSetId })] }),
      [`GET ${dualPage}/builds/3`]: () => dualPayload,
    });
    renderLabScreen({ signedIn: false, renderScreen: (props) => <SetPageScreen setId={dualSetId} {...props} /> });
    fireEvent.click(await screen.findByRole("button", { name: "View Blipmon" }));
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByRole("heading", { name: "Option effect: Signal Flood" })).toBeTruthy();
    expect(dialog.getByText(/Gain 2 memory/)).toBeTruthy();
  });

  it("copies a set the author opened for copies and opens the new draft", async () => {
    const copiedId = "C4P7Y2ME";
    const requests = stubLabFetch({
      [PAGE]: () => createPage({ canCopy: true }),
      [BUILD]: () => payload,
      [`POST /account/custom-sets/${setId}/copies`]: () => createOwnSet({ setId: copiedId }),
    });
    const { navigate } = openSet(true);
    fireEvent.click(await screen.findByRole("button", { name: "Copy and edit" }));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith(customCardsRoutes.setWorkspace({ setId: copiedId })));
    expect(requests).toContain(`POST /account/custom-sets/${setId}/copies`);
  });

  it("offers no copy without the author's permission", async () => {
    stubLabFetch({ [PAGE]: () => createPage(), [BUILD]: () => payload });
    openSet(true);
    await screen.findByRole("button", { name: "Add set" });
    expect(screen.queryByRole("button", { name: "Copy and edit" })).toBeNull();
  });

  it("adds, updates and removes a set for a signed-in player", async () => {
    let libraryBuild: number | null = null;
    stubLabFetch({
      [PAGE]: () => createPage({ libraryBuild }),
      [BUILD]: () => payload,
      [`PUT ${LIBRARY}`]: () => {
        libraryBuild = libraryBuild === null ? 2 : 3;
        return {};
      },
      [`DELETE ${LIBRARY}`]: () => {
        libraryBuild = null;
        return undefined;
      },
    });
    const { navigate } = openSet(true);
    fireEvent.click(await screen.findByRole("button", { name: "Add set" }));
    expect(await screen.findByText("Added Tidebreak Relay to your sets")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Add set" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Update to v3" }));
    expect(await screen.findByText(/^Added \(v3\)/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Update to v3" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Build deck" }));
    expect(navigate).toHaveBeenCalledWith(customCardsRoutes.newDeck({ setId }));
    fireEvent.click(screen.getByRole("button", { name: "Remove set" }));
    expect(await screen.findByRole("button", { name: "Add set" })).toBeTruthy();
  });

  it("keeps the page and explains why a set could not be added", async () => {
    stubLabFetch({
      [PAGE]: () => createPage(),
      [BUILD]: () => payload,
      [`PUT ${LIBRARY}`]: () => refuseRequest("limit_reached"),
    });
    openSet(true);
    fireEvent.click(await screen.findByRole("button", { name: "Add set" }));
    expect(await screen.findByText(/You reached the limit/)).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Add set" }).disabled).toBe(false);
  });

  it("gives the owner the workspace and no library or report actions", async () => {
    stubLabFetch({ [PAGE]: () => createPage({ isOwner: true, visibility: "draft" }), [BUILD]: () => payload });
    const { navigate } = openSet(true);
    fireEvent.click(await screen.findByRole("button", { name: "Edit set" }));
    expect(navigate).toHaveBeenCalledWith(customCardsRoutes.setWorkspace({ setId }));
    expect(screen.getByText("Only you can open this page")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Add set" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Report set" })).toBeNull();
  });

  it("sends a report for the published version", async () => {
    const reports: unknown[] = [];
    stubLabFetch({
      [PAGE]: () => createPage(),
      [BUILD]: () => payload,
      [`POST /community/custom-sets/${setId}/reports`]: ({ body }) => {
        reports.push(body);
        return undefined;
      },
    });
    openSet(true);
    fireEvent.click(await screen.findByRole("button", { name: "Report set" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getAllByRole("radio")[0]!);
    fireEvent.submit(dialog.querySelector("form")!);
    await waitFor(() => expect(reports).toEqual([expect.objectContaining({ build: 3 })]));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("introduces a set shared by link", async () => {
    stubLabFetch({ [PAGE]: () => createPage({ visibility: "unlisted" }), [BUILD]: () => payload });
    openSet(false);
    expect(await screen.findByText("Marlowe shared this set")).toBeTruthy();
  });

  it("explains a missing set and retries a failed request", async () => {
    let error: "set_not_found" | "not_available" = "not_available";
    stubLabFetch({ [PAGE]: () => refuseRequest(error) });
    const { navigate } = openSet(false);
    expect(await screen.findByText("Could not load this page")).toBeTruthy();
    error = "set_not_found";
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Set not available")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Browse sets" }));
    expect(navigate).toHaveBeenCalledWith(customCardsRoutes.browseSets());
  });
});
