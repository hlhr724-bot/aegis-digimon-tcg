// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BrowseSetsScreen } from "@/customCards/lab/BrowseSetsScreen";
import { createOwnSet } from "@/customCards/lab/testkit/createOwnSet";
import { createSetSummary } from "@/customCards/lab/testkit/createSetSummary";
import { refuseRequest } from "@/customCards/lab/testkit/refuseRequest";
import { renderLabScreen } from "@/customCards/lab/testkit/renderLabScreen";
import { stubLabFetch } from "@/customCards/lab/testkit/stubLabFetch";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";

const LIST = "GET /community/custom-sets";
const OWN_SETS = "GET /account/custom-sets";
const tidebreak = createSetSummary();
const kiln = createSetSummary({ setId: "KLN7E9RA", name: "Kiln and Ember" });
const choir = createSetSummary({ setId: "SLT4B6TQ", name: "Saltmarsh Choir" });

const openBrowse = (signedIn = false) =>
  renderLabScreen({ signedIn, renderScreen: (props) => <BrowseSetsScreen {...props} /> });

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("browsing sets", () => {
  it("lets a visitor load more sets and open one", async () => {
    stubLabFetch({
      [LIST]: ({ query }) =>
        query.get("page") === "1"
          ? { sets: [tidebreak, kiln], hasMore: true }
          : { sets: [kiln, choir], hasMore: false },
    });
    const { navigate } = openBrowse();
    expect(await screen.findByRole("heading", { name: "Tidebreak Relay" })).toBeTruthy();
    expect(screen.getByText(/They are not official/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Load more" }));
    fireEvent.click(await screen.findByRole("link", { name: "Saltmarsh Choir" }));
    expect(navigate).toHaveBeenCalledWith(customCardsRoutes.setPage({ setId: "SLT4B6TQ" }));
    expect(screen.getAllByRole("link", { name: "Kiln and Ember" })).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
  });

  it("searches from the first page in the chosen order", async () => {
    const queries: string[] = [];
    stubLabFetch({
      [LIST]: ({ query }) => {
        queries.push(query.toString());
        return { sets: query.has("search") ? [] : [tidebreak], hasMore: false };
      },
    });
    openBrowse();
    await screen.findByRole("heading", { name: "Tidebreak Relay" });
    fireEvent.change(screen.getByRole("combobox", { name: "Sort sets" }), { target: { value: "played" } });
    await waitFor(() => expect(queries.at(-1)).toBe("sort=played&page=1"));
    fireEvent.change(screen.getByLabelText("Search sets"), { target: { value: " kiln " } });
    expect(await screen.findByText("No sets match “kiln”")).toBeTruthy();
    expect(queries.at(-1)).toBe("search=kiln&sort=played&page=1");
    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(await screen.findByRole("heading", { name: "Tidebreak Relay" })).toBeTruthy();
  });

  it("explains an empty list and asks a visitor to sign in before creating a set", async () => {
    stubLabFetch({ [LIST]: () => ({ sets: [], hasMore: false }) });
    const { onSignIn } = openBrowse();
    expect(await screen.findByText("No Listed sets yet")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "New set" })[0]!);
    expect(screen.getByRole("dialog", { name: "Sign in first" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(onSignIn).toHaveBeenCalledOnce();
  });

  it("offers another try after a failed request", async () => {
    let isBroken = true;
    stubLabFetch({
      [LIST]: () => (isBroken ? refuseRequest("not_available") : { sets: [tidebreak], hasMore: false }),
    });
    openBrowse();
    expect(await screen.findByText("Could not load sets")).toBeTruthy();
    isBroken = false;
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Tidebreak Relay" })).toBeTruthy();
    expect(screen.queryByText("Could not load sets")).toBeNull();
  });

  it("opens a pasted set link instead of searching for it", async () => {
    const queries: string[] = [];
    stubLabFetch({
      [LIST]: ({ query }) => {
        queries.push(query.toString());
        return { sets: query.has("search") ? [] : [tidebreak], hasMore: false };
      },
    });
    const { navigate } = openBrowse();
    await screen.findByRole("heading", { name: "Tidebreak Relay" });
    const search = screen.getByLabelText("Search sets");
    fireEvent.change(search, { target: { value: "https://example.com/community/custom/sets/K7M4Q2XP" } });
    expect(within(screen.getByRole("search")).getByRole("button", { name: "Open set" }).getAttribute("type")).toBe(
      "submit",
    );
    fireEvent.submit(search.closest("form")!);
    expect(navigate).toHaveBeenCalledWith(customCardsRoutes.setPage({ setId: "K7M4Q2XP" }));
    fireEvent.change(search, { target: { value: "https://example.com/decks" } });
    expect(within(screen.getByRole("search")).queryByRole("button")).toBeNull();
    fireEvent.submit(search.closest("form")!);
    await screen.findByText(/No sets match/);
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(queries).toEqual(["sort=new&page=1", expect.stringContaining("decks")]);
  });

  it("lists the player's own sets and opens a workspace", async () => {
    stubLabFetch({
      [LIST]: () => ({ sets: [], hasMore: false }),
      [OWN_SETS]: () => ({ sets: [createOwnSet()] }),
    });
    const { navigate } = openBrowse(true);
    const own = await screen.findByRole("link", { name: "Tidebreak Relay" });
    expect(own.textContent).toBe("TBR");
    fireEvent.click(own);
    expect(navigate).toHaveBeenCalledWith(customCardsRoutes.setWorkspace({ setId: "K7M4Q2XP" }));
    fireEvent.click(screen.getByRole("link", { name: "Card Lab" }));
    expect(navigate).toHaveBeenCalledWith(customCardsRoutes.cardLab());
    fireEvent.click(screen.getAllByRole("button", { name: "New set" })[0]!);
    expect(screen.getByRole("dialog", { name: "New set" })).toBeTruthy();
  });

  it("explains the set limit instead of offering another set", async () => {
    const sets = ["K7M4Q2XP", "DRFT2222", "DRFT3333"].map((setId) => createOwnSet({ setId, name: setId }));
    stubLabFetch({ [LIST]: () => ({ sets: [], hasMore: false }), [OWN_SETS]: () => ({ sets }) });
    openBrowse(true);
    expect((await screen.findByText("Max 3 sets")).title).toContain("You used all 3 set slots");
    await screen.findByText("No Listed sets yet");
    expect(screen.queryByRole("button", { name: "New set" })).toBeNull();
  });

  it("keeps browsing when the player's own sets fail to load", async () => {
    const requests = stubLabFetch({
      [LIST]: () => ({ sets: [tidebreak], hasMore: false }),
      [OWN_SETS]: () => refuseRequest("not_available"),
    });
    openBrowse(true);
    expect(await screen.findByRole("heading", { name: "Tidebreak Relay" })).toBeTruthy();
    expect(requests).toContain(OWN_SETS);
    expect(screen.getByRole("button", { name: "New set" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Card Lab" })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
