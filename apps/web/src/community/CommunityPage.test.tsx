// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CommunityPage } from "@/community/CommunityPage";
import { CommunitySection } from "@/community/CommunitySection";
import { customCardsConfigurationStore } from "@/customCards/configuration/customCardsConfigurationStore";
import { stubCustomCardsFetch } from "@/customCards/testkit/stubCustomCardsFetch";
import { I18nProvider } from "@/i18n/I18nProvider";

function renderPage({ metaAvailable }: { metaAvailable: boolean }) {
  const onSectionChange = vi.fn<(section: CommunitySection) => void>();
  render(
    <I18nProvider>
      <CommunityPage
        section={CommunitySection.DECKS.value}
        metaAvailable={metaAvailable}
        onSectionChange={onSectionChange}
      >
        <p>Body</p>
      </CommunityPage>
    </I18nProvider>,
  );
  return onSectionChange;
}

function stubAccess(canUse: boolean) {
  stubCustomCardsFetch({ "/community/custom-sets/configuration": { audience: "staff", canUse, limits: {} } });
}

const tabNames = () => screen.getAllByRole("tab").map((tab) => tab.textContent);

describe("CommunityPage", () => {
  beforeEach(() => {
    customCardsConfigurationStore.reset();
    stubAccess(false);
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("shows the Custom tab after Decks only when the viewer can use custom cards", async () => {
    renderPage({ metaAvailable: true });
    await waitFor(() => expect(customCardsConfigurationStore.get()?.canUse).toBe(false));
    expect(tabNames()).not.toContain("Custom");
    cleanup();
    customCardsConfigurationStore.reset();
    stubAccess(true);
    const onSectionChange = renderPage({ metaAvailable: true });
    fireEvent.click(await screen.findByRole("tab", { name: "Custom" }));
    expect(tabNames()).toEqual(["Decks", "Custom", "Meta", "Roadmap", "Bugs", "Ideas"]);
    expect(onSectionChange).toHaveBeenCalledWith(CommunitySection.CUSTOM.value);
  });

  it("shows the decks, meta, roadmap and bugs and ideas tabs and opens the chosen one", () => {
    const onSectionChange = renderPage({ metaAvailable: true });

    expect(screen.getByRole("heading", { level: 1, name: "Community" })).toBeTruthy();
    const tabs = screen.getAllByRole("tab").map((tab) => tab.textContent);
    expect(tabs).toEqual(["Decks", "Meta", "Roadmap", "Bugs", "Ideas"]);
    expect(screen.getByRole("tab", { name: "Decks" }).getAttribute("aria-selected")).toBe("true");

    fireEvent.click(screen.getByRole("tab", { name: "Meta" }));
    expect(onSectionChange).toHaveBeenCalledWith(CommunitySection.META.value);
  });

  it("hides the meta tab when ranked statistics are unavailable", () => {
    renderPage({ metaAvailable: false });

    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["Decks", "Roadmap", "Bugs", "Ideas"]);
  });
});
