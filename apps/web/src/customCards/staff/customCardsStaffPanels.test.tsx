import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import type { CustomSetSummary } from "@aegis/shared/customCards/CustomSetContracts";
import type { ReportedCustomSet } from "@aegis/shared/customCards/CustomModerationContracts";
import { AccountApiError } from "@/account/client";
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
    iconImageHash: null,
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
      request: { decision: "approve", expectedBuild: 5, note: "Nice set" },
    },
    { button: "Decline", decision: "reject", note: " ", request: { decision: "reject", expectedBuild: 5 } },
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
    const summary = await screen.findByText("Custom set listing requests (0)");
    expect(document.activeElement).toBe(summary);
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

  it("show the new version and ask for a new decision when the set changed", async () => {
    const newSet = buildSet({ latestBuild: { ...buildSet().latestBuild, build: 6, cardCount: 13 } });
    stubLists({ sets: [newSet], reported: [] });
    vi.mocked(customCardsApi.listListingRequests).mockResolvedValueOnce({
      requests: [{ set: buildSet(), requestedAt: REQUESTED_AT }],
    });
    const decideListing = vi
      .spyOn(customCardsApi, "decideListing")
      .mockRejectedValueOnce(new AccountApiError(409, "reports_changed"))
      .mockResolvedValue(null);
    renderPanels();
    fireEvent.click(await screen.findByRole("button", { name: "Approve" }));
    expect(await screen.findByText(/13 cards/)).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toContain("This case changed");
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(await screen.findByText("Custom set listing requests (0)")).toBeTruthy();
    expect(decideListing).toHaveBeenLastCalledWith({
      setId: "K7M4Q2XP",
      request: { decision: "approve", expectedBuild: 6 },
    });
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
      request: { resolution: "dismiss", expected: { moderationState: "ok", latestReportAt: REQUESTED_AT } },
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
    const summary = await screen.findByText("Reported custom sets (0)");
    expect(document.activeElement).toBe(summary);
    expect(resolveReports).toHaveBeenCalledExactlyOnceWith({
      setId: "K7M4Q2XP",
      request: {
        resolution: "block",
        note: "Stolen art",
        expected: { moderationState: "ok", latestReportAt: REQUESTED_AT },
      },
    });
  });

  it("leave the focus in a note that the moderator writes while another decision is saved", async () => {
    const otherSet = { ...reportedSet, set: buildSet({ setId: "OTHERSET", name: "Emberfall" }) };
    stubLists({ sets: [], reported: [reportedSet, otherSet] });
    vi.spyOn(customCardsApi, "resolveReports").mockResolvedValue(null);
    renderPanels();
    fireEvent.click((await screen.findAllByRole("button", { name: "Block set" }))[1]!);
    fireEvent.click(screen.getByRole("button", { name: "Dismiss reports" }));
    expect(await screen.findByText("Reported custom sets (1)")).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Note to the author (optional)" }));
  });

  it("refresh a case that changed, keep the message and the note, and ask for a new decision", async () => {
    const otherSet = { ...reportedSet, set: buildSet({ setId: "OTHERSET", name: "Emberfall" }) };
    stubLists({ sets: [], reported: [reportedSet, otherSet] });
    const newReport = { ...reportedSet.reports[0]!, reason: "sexual" as const, createdAt: REQUESTED_AT + 1 };
    const changedSet = { ...reportedSet, reports: [newReport, ...reportedSet.reports] };
    vi.mocked(customCardsApi.listReports).mockResolvedValueOnce({ sets: [reportedSet, otherSet] });
    vi.mocked(customCardsApi.listReports).mockResolvedValue({ sets: [changedSet, otherSet] });
    const resolveReports = vi
      .spyOn(customCardsApi, "resolveReports")
      .mockRejectedValueOnce(new AccountApiError(409, "reports_changed"))
      .mockResolvedValue(null);
    renderPanels();
    for (const button of await screen.findAllByRole("button", { name: "Block set" })) {
      fireEvent.click(button);
    }
    const [note, otherNote] = screen.getAllByRole("textbox", { name: "Note to the author (optional)" });
    fireEvent.change(note!, { target: { value: "Stolen art" } });
    fireEvent.change(otherNote!, { target: { value: "Untouched" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Yes, block it" })[0]!);
    expect(await screen.findByText("Sexual or adult image")).toBeTruthy();
    const message = screen.getByRole("alert");
    expect(message.textContent).toContain("This case changed");
    expect(message.parentElement).toBe(document.activeElement);
    const readNotes = () => screen.getAllByRole<HTMLTextAreaElement>("textbox").map(({ value }) => value);
    expect(readNotes()).toEqual(["Untouched"]);
    fireEvent.click(screen.getByRole("button", { name: "Block set" }));
    expect(readNotes()).toEqual(["Stolen art", "Untouched"]);
    expect(resolveReports).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getAllByRole("button", { name: "Yes, block it" })[0]!);
    expect(await screen.findByText("Reported custom sets (1)")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(resolveReports).toHaveBeenLastCalledWith({
      setId: "K7M4Q2XP",
      request: {
        resolution: "block",
        note: "Stolen art",
        expected: { moderationState: "ok", latestReportAt: REQUESTED_AT + 1 },
      },
    });
  });

  it("focus the message again when the next decision also comes too late", async () => {
    stubLists({ sets: [] });
    vi.spyOn(customCardsApi, "resolveReports").mockImplementation(async () => {
      throw new AccountApiError(409, "reports_changed");
    });
    renderPanels();
    fireEvent.click(await screen.findByRole("button", { name: "Dismiss reports" }));
    const message = await screen.findByRole("alert");
    const dismiss = screen.getByRole<HTMLButtonElement>("button", { name: "Dismiss reports" });
    await waitFor(() => expect(dismiss.disabled).toBe(false));
    dismiss.focus();
    fireEvent.click(dismiss);
    await waitFor(() => expect(message.parentElement).toBe(document.activeElement));
  });

  it("wait for the current list before the next decision, also after the list failed to load", async () => {
    stubLists({ sets: [] });
    const waiting: { resolve: (answer: { sets: ReportedCustomSet[] }) => void; reject: (error: Error) => void }[] = [];
    vi.spyOn(customCardsApi, "resolveReports").mockRejectedValue(new AccountApiError(409, "reports_changed"));
    renderPanels();
    fireEvent.click(await screen.findByRole("button", { name: "Block set" }));
    const noteField = screen.getByRole("textbox", { name: "Note to the author (optional)" });
    fireEvent.change(noteField, { target: { value: "Stolen art" } });
    vi.mocked(customCardsApi.listReports).mockImplementation(
      () => new Promise((resolve, reject) => waiting.push({ resolve, reject })),
    );
    const readBlockButton = () => screen.getByRole<HTMLButtonElement>("button", { name: "Yes, block it" });
    fireEvent.click(readBlockButton());
    await screen.findByRole("alert");
    expect(readBlockButton().disabled).toBe(true);
    waiting[0]!.reject(new Error("offline"));
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(readBlockButton().disabled).toBe(true);
    waiting[1]!.resolve({ sets: [{ ...reportedSet, moderationState: "blocked" }] });
    const block = await screen.findByRole<HTMLButtonElement>("button", { name: "Block set" });
    expect(block.disabled).toBe(false);
    fireEvent.click(block);
    expect(screen.getByRole<HTMLTextAreaElement>("textbox").value).toBe("Stolen art");
  });

  it("keep the message when another moderator already closed the case", async () => {
    stubLists({ sets: [] });
    vi.mocked(customCardsApi.listReports).mockResolvedValueOnce({ sets: [reportedSet] });
    vi.mocked(customCardsApi.listReports).mockResolvedValue({ sets: [] });
    vi.spyOn(customCardsApi, "resolveReports").mockRejectedValue(new AccountApiError(409, "reports_changed"));
    renderPanels();
    fireEvent.click(await screen.findByRole("button", { name: "Dismiss reports" }));
    expect(await screen.findByText("Reported custom sets (0)")).toBeTruthy();
    const message = screen.getByRole("alert");
    expect(message.textContent).toBe("This case changed, so your decision was not saved. Check the updated list.");
    expect(message.parentElement).toBe(document.activeElement);
  });
});
