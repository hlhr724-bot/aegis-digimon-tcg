// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it } from "vitest";
import { I18nProvider } from "@/i18n/I18nProvider";
import { LOCALE_STORAGE_KEY } from "@/i18n/locales";
import type { SocialConnection } from "@/social/SocialConnection";
import { SocialContext } from "@/social/SocialContext";
import { SocialNotice } from "@/social/SocialNotice";

const connection: SocialConnection = {
  connected: true,
  friends: [],
  invites: [],
  revision: 0,
  dismissNotice: () => {},
  invite: () => {},
  answer: () => {},
  refresh: () => {},
};

beforeEach(() => {
  localStorage.setItem(LOCALE_STORAGE_KEY, "en");
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

it.each([
  ["account_silenced", "Your account cannot write messages right now."],
  ["rate_limited", "The message could not be delivered. Wait a moment and try again."],
])("explains the %s error of a direct message", (error, text) => {
  render(
    <I18nProvider>
      <SocialContext.Provider value={{ ...connection, error }}>
        <SocialNotice />
      </SocialContext.Provider>
    </I18nProvider>,
  );
  expect(screen.getByText(text)).toBeTruthy();
});
