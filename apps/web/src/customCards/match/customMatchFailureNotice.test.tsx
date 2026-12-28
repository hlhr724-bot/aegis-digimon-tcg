// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CustomMatchFailureNotice } from "@/customCards/match/CustomMatchFailureNotice";
import { createCustomBuildPayload } from "@/customCards/testkit/createCustomBuildPayload";
import { stubCustomCardsFetch } from "@/customCards/testkit/stubCustomCardsFetch";
import { I18nProvider } from "@/i18n/I18nProvider";

const own = createCustomBuildPayload({ build: 61 });
const other = createCustomBuildPayload({
  setId: "BBBBBBBB",
  build: 62,
  name: "Ember Court",
  cards: [{ cardNumber: 9, facts: { name: "Ember Judge" } }],
});
const customBuild = "K7M4Q2XP:61,BBBBBBBB:62";

beforeEach(() => localStorage.setItem("aegis.locale", "en"));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function openNotice({ cardId, signedIn = true }: { cardId: string; signedIn?: boolean }) {
  const fetchStub = stubCustomCardsFetch({ "/builds/61": own, "/builds/62": other, "/reports": null });
  render(
    <I18nProvider>
      <CustomMatchFailureNotice customBuild={customBuild} reason="step_budget" cardId={cardId} signedIn={signedIn} />
    </I18nProvider>,
  );
  return fetchStub;
}

it("names the failing card and reports the set that owns it", async () => {
  const fetchStub = openNotice({ cardId: other.cards[0]!.definition.cardId });
  expect(await screen.findByText(/Ember Judge/)).toBeTruthy();
  expect(screen.getByText(/took too many steps/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Report this set" }));
  expect(await screen.findByRole("heading", { name: "Ember Court" })).toBeTruthy();
  fireEvent.click(screen.getByRole("radio", { name: "Something else" }));
  fireEvent.click(screen.getByRole("button", { name: "Send report" }));
  await waitFor(() => expect(fetchStub.mock.calls.some(([, init]) => init?.method === "POST")).toBe(true));
  const [url, init] = fetchStub.mock.calls.find(([, options]) => options?.method === "POST")!;
  expect(String(url)).toContain("BBBBBBBB");
  expect(JSON.parse(String(init!.body))).toMatchObject({ build: 62, cardNumber: 9 });
});

it("offers a report for each set when the failing card is not known", async () => {
  openNotice({ cardId: "" });
  expect(await screen.findByRole("button", { name: "Report Tidebreak Rebellion" })).toBeTruthy();
  expect(await screen.findByRole("button", { name: "Report Ember Court" })).toBeTruthy();
  expect(screen.getByText(/could not tell which card/)).toBeTruthy();
});

it("asks a signed-out player to sign in before reporting", () => {
  openNotice({ cardId: "", signedIn: false });
  expect(screen.getByText("Sign in to report this set.")).toBeTruthy();
  expect(screen.queryByRole("button")).toBeNull();
});
