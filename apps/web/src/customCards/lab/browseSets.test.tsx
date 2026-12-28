// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BrowseSetsScreen } from "@/customCards/lab/BrowseSetsScreen";
import { createSetSummary } from "@/customCards/lab/testkit/createSetSummary";
import { refuseRequest } from "@/customCards/lab/testkit/refuseRequest";
import { renderLabScreen } from "@/customCards/lab/testkit/renderLabScreen";
import { stubLabFetch } from "@/customCards/lab/testkit/stubLabFetch";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";

const LIST = "GET /community/custom-sets";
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
    fireEvent.click(screen.getByRole("button", { name: "Most played" }));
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

  it("opens a pasted set link and refuses any other link", async () => {
    stubLabFetch({ [LIST]: () => ({ sets: [], hasMore: false }) });
    const { navigate } = openBrowse();
    await screen.findByText("No Listed sets yet");
    const link = screen.getByLabelText("Set link");
    fireEvent.change(link, { target: { value: "https://example.com/decks" } });
    fireEvent.click(screen.getByRole("button", { name: "Open set" }));
    expect(screen.getByText(/does not point to a set/)).toBeTruthy();
    expect(navigate).not.toHaveBeenCalled();
    fireEvent.change(link, { target: { value: "https://example.com/collection/lab/sets/K7M4Q2XP" } });
    fireEvent.click(screen.getByRole("button", { name: "Open set" }));
    expect(navigate).toHaveBeenCalledWith(customCardsRoutes.setPage({ setId: "K7M4Q2XP" }));
  });
});
