// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ReportCustomSetDialog } from "@/customCards/components/ReportCustomSetDialog";
import { stubCustomCardsFetch } from "@/customCards/testkit/stubCustomCardsFetch";
import { I18nProvider } from "@/i18n/I18nProvider";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function openReport() {
  const onClose = vi.fn<() => void>();
  const onSent = vi.fn<() => void>();
  render(
    <I18nProvider>
      <ReportCustomSetDialog
        customBuild={{ setId: "K7M4Q2XP", build: 3 }}
        subjectName="Tide Card 6"
        cardNumber={6}
        onClose={onClose}
        onSent={onSent}
      />
    </I18nProvider>,
  );
  return { onClose, onSent };
}

it("sends the chosen reason with the build and the card", async () => {
  const fetchStub = stubCustomCardsFetch({ "/K7M4Q2XP/reports": null });
  const { onSent } = openReport();
  const send = screen.getByRole<HTMLButtonElement>("button", { name: "Send report" });
  expect(screen.getAllByRole("radio")).toHaveLength(6);
  expect(send.disabled).toBe(true);
  fireEvent.click(screen.getByRole("radio", { name: "Art used without permission" }));
  fireEvent.change(screen.getByRole("textbox"), { target: { value: " Taken from a gallery " } });
  fireEvent.click(send);
  await waitFor(() => expect(onSent).toHaveBeenCalledTimes(1));
  expect(JSON.parse(String(fetchStub.mock.calls[0]![1]?.body))).toEqual({
    reason: "stolen",
    details: "Taken from a gallery",
    build: 3,
    cardNumber: 6,
  });
});

it("keeps the report open when it cannot be sent and closes with Escape", async () => {
  stubCustomCardsFetch({});
  const { onClose, onSent } = openReport();
  fireEvent.click(screen.getByRole("radio", { name: "Something else" }));
  fireEvent.click(screen.getByRole("button", { name: "Send report" }));
  expect(await screen.findByText("That did not work. Check your connection and try again.")).toBeTruthy();
  expect(onSent).not.toHaveBeenCalled();
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  expect(onClose).toHaveBeenCalledTimes(1);
});
