// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import type { CustomSetSummary } from "@aegis/shared/customCards/CustomSetContracts";
import type { ReportedCustomSet } from "@aegis/shared/customCards/CustomModerationContracts";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import { customCardsConfigurationStore } from "@/customCards/configuration/customCardsConfigurationStore";
import { CustomCardsStaffPanels } from "@/customCards/staff/CustomCardsStaffPanels";
import { stubCustomCardsFetch } from "@/customCards/testkit/stubCustomCardsFetch";
import { I18nProvider } from "@/i18n/I18nProvider";

const REQUESTED_AT = Date.UTC(2026, 9, 1);

function buildSet(overrides: Partial<CustomSetSummary> = {}): CustomSetSummary {
  return {
    setId: "K7M4Q2XP",
    setCode: "TBR",
    name: "Tidebreak",
    description: "Pirates of the deep",
    authorName: "Marlowe",
    coverImageHash: null,
    colors: [],
    lastPlayedAt: null,
    latestBuild: {
      setId: "K7M4Q2XP",
      build: 5,
      kind: "published",
      version: 2,
      notes: "",
      cardCount: 12,
      manualCount: 0,
      byteSize: 100,
      createdAt: REQUESTED_AT,
    },
    ...overrides,
  };
}

const reportedSet: ReportedCustomSet = {
  set: buildSet(),
  moderationState: "ok",
  reports: [
    {
      reason: "stolen",
      details: "Taken from a gallery",
      build: 5,
      cardNumber: 6,
      reporterName: "Kai",
      createdAt: REQUESTED_AT,
    },
    { reason: "hate", details: null, build: 3, cardNumber: null, reporterName: null, createdAt: REQUESTED_AT },
  ],
};

function renderPanels() {
  render(
    <I18nProvider>
      <CustomCardsStaffPanels />
    </I18nProvider>,
  );
}

function stubLists({ sets = [buildSet()], reported = [reportedSet] } = {}) {
  vi.spyOn(customCardsApi, "getConfiguration").mockResolvedValue({
    audience: "staff",
    canUse: true,
    limits: customCardLimits,
  });
  vi.spyOn(customCardsApi, "listListingRequests").mockResolvedValue({
    requests: sets.map((set) => ({ set, requestedAt: REQUESTED_AT })),
  });
  vi.spyOn(customCardsApi, "listReports").mockResolvedValue({ sets: reported });
}

beforeEach(() => {
  localStorage.setItem("aegis.locale", "en");
  customCardsConfigurationStore.reset();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("the custom cards staff panels", () => {
  it("stay hidden and load nothing when custom cards are off", async () => {
    const fetchStub = stubCustomCardsFetch({
      "/community/custom-sets/configuration": { audience: "off", canUse: false, limits: {} },
    });
    renderPanels();
    await waitFor(() => expect(customCardsConfigurationStore.get()?.canUse).toBe(false));
    expect(document.querySelector("details")).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
    expect(fetchStub).toHaveBeenCalledTimes(1);
  });

  it("show a loading state, then the empty lists", async () => {
    stubLists({ sets: [], reported: [] });
    renderPanels();
    expect(await screen.findAllByText("Loading...")).toHaveLength(2);
    expect(await screen.findByText("No set is waiting for a listing decision.")).toBeTruthy();
    expect(await screen.findByText("No custom set has open reports.")).toBeTruthy();
  });

  it("load a failed list again on request", async () => {
    stubLists({ reported: [] });
    vi.mocked(customCardsApi.listListingRequests).mockRejectedValueOnce(new Error("offline"));
    renderPanels();
    expect(await screen.findByText("Could not load the listing requests")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Custom set listing requests (1)")).toBeTruthy();
  });

  it.each([
    {
      button: "Approve",
      decision: "approve",
      note: "  Nice set  ",
      request: { decision: "approve", note: "Nice set" },
    },
    { button: "Decline", decision: "reject", note: " ", request: { decision: "reject" } },
  ])("send the $decision decision and remove the request", async ({ button, note, request }) => {
    stubLists({ reported: [] });
    const decideListing = vi.spyOn(customCardsApi, "decideListing").mockResolvedValue(null);
    renderPanels();
    const link = await screen.findByRole("link", { name: /Tidebreak/ });
    expect(link.getAttribute("href")).toBe("/community/custom/sets/K7M4Q2XP");
    const noteField = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Note to the author (optional)" });
    expect(noteField.maxLength).toBe(customCardLimits.staffNoteMaxLength);
    fireEvent.change(noteField, { target: { value: note } });
    fireEvent.click(screen.getByRole("button", { name: button }));
    expect(await screen.findByText("Custom set listing requests (0)")).toBeTruthy();
    expect(screen.queryByText("Tidebreak")).toBeNull();
    expect(decideListing).toHaveBeenCalledExactlyOnceWith({ setId: "K7M4Q2XP", request });
  });

  it("keep a request in the list when the decision fails", async () => {
    stubLists({ reported: [] });
    vi.spyOn(customCardsApi, "decideListing").mockRejectedValue(new Error("offline"));
    renderPanels();
    fireEvent.click(await screen.findByRole("button", { name: "Approve" }));
    expect((await screen.findByRole("alert")).textContent).toContain("That did not work.");
    expect(screen.getByText("Tidebreak")).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Approve" }).disabled).toBe(false);
  });

  it("show every report and dismiss them together", async () => {
    const otherSet = { ...reportedSet, set: buildSet({ setId: "OTHERSET", name: "Emberfall" }) };
    stubLists({ sets: [], reported: [reportedSet, otherSet] });
    const resolveReports = vi.spyOn(customCardsApi, "resolveReports").mockResolvedValue(null);
    renderPanels();
    expect(await screen.findByText("Reported custom sets (2)")).toBeTruthy();
    const [firstReport, secondReport] = [...document.querySelectorAll(".reported-tournaments__reports li")];
    expect(firstReport!.textContent).toMatch(/^Art used without permissionTaken from a galleryv2 · TBR-0*6 · Kai · /);
    expect(secondReport!.textContent).toMatch(/^Hate or harassmentOlder version \(build 3\) · A former player · /);
    fireEvent.click(screen.getAllByRole("button", { name: "Dismiss reports" })[0]!);
    expect(await screen.findByText("Reported custom sets (1)")).toBeTruthy();
    expect(screen.queryByText("Tidebreak")).toBeNull();
    expect(screen.getByText("Emberfall")).toBeTruthy();
    expect(resolveReports).toHaveBeenCalledExactlyOnceWith({
      setId: "K7M4Q2XP",
      request: { resolution: "dismiss" },
    });
  });

  it("ask for confirmation before blocking a set", async () => {
    stubLists({ sets: [] });
    const resolveReports = vi.spyOn(customCardsApi, "resolveReports").mockResolvedValue(null);
    renderPanels();
    fireEvent.click(await screen.findByRole("button", { name: "Block set" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    fireEvent.click(screen.getByRole("button", { name: "Block set" }));
    expect(resolveReports).not.toHaveBeenCalled();
    const noteField = screen.getByRole("textbox", { name: "Note to the author (optional)" });
    expect(document.activeElement).toBe(noteField);
    fireEvent.change(noteField, { target: { value: "Stolen art" } });
    fireEvent.click(screen.getByRole("button", { name: "Yes, block it" }));
    expect(await screen.findByText("Reported custom sets (0)")).toBeTruthy();
    expect(resolveReports).toHaveBeenCalledExactlyOnceWith({
      setId: "K7M4Q2XP",
      request: { resolution: "block", note: "Stolen art" },
    });
  });
});
