// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AccountSanction } from "@aegis/shared/moderation/AccountSanction";
import { AccountSanctionPanel } from "@/account/sanctions/AccountSanctionPanel";
import { I18nProvider } from "@/i18n/I18nProvider";
import { LOCALE_STORAGE_KEY } from "@/i18n/locales";

const suspension: AccountSanction = { kind: "suspension", reason: "Threats", createdAt: 1, expiresAt: null };

function show(replies: [status: number, body: unknown][]) {
  const fetcher = vi.fn<typeof fetch>(async () => {
    const [status, body] = replies.shift()!;
    return Response.json(body, { status });
  });
  vi.stubGlobal("fetch", fetcher);
  render(
    <I18nProvider>
      <AccountSanctionPanel accountId="account-1" name="Mika" feedbackId={42} />
    </I18nProvider>,
  );
  return fetcher;
}

function apply(): void {
  fireEvent.click(screen.getByRole("radio", { name: "Suspend" }));
  fireEvent.change(screen.getByLabelText("Duration"), { target: { value: "permanent" } });
  fireEvent.change(screen.getByLabelText("Reason shown to the player"), { target: { value: "Threats" } });
  fireEvent.click(screen.getByRole("button", { name: "Apply" }));
}

beforeEach(() => {
  localStorage.setItem(LOCALE_STORAGE_KEY, "en");
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("AccountSanctionPanel", () => {
  it("suspends the account from the report and lifts the suspension", async () => {
    const fetcher = show([
      [200, { sanctions: [] }],
      [200, { sanctions: [suspension] }],
      [200, { sanctions: [] }],
    ]);
    expect(screen.getByRole("button", { name: "Apply" })).toHaveProperty("disabled", true);
    apply();
    const lift = await screen.findByRole("button", { name: "Lift" });
    expect(screen.getByRole("listitem").textContent).toContain("no end date: Threats");
    const [url, init] = fetcher.mock.calls[1]!;
    expect(String(url)).toMatch(/\/account\/admin\/sanctions\/account-1\/suspension$/);
    expect(init?.method).toBe("PUT");
    expect(JSON.parse(String(init?.body))).toEqual({ duration: "permanent", reason: "Threats", feedbackId: 42 });
    fireEvent.click(lift);
    await waitFor(() => expect(screen.queryByRole("button", { name: "Lift" })).toBeNull());
    expect(fetcher.mock.calls[2]![1]?.method).toBe("DELETE");
  });

  it("explains why an admin cannot be sanctioned and keeps the reason", async () => {
    show([
      [200, { sanctions: [] }],
      [409, { error: "cannot_sanction_admin" }],
    ]);
    apply();
    expect((await screen.findByRole("alert")).textContent).toContain("Remove the admin role");
    expect(screen.getByLabelText("Reason shown to the player")).toHaveProperty("value", "Threats");
  });
});
