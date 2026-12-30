import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { formatCustomCardId } from "@aegis/shared/customCards/formatCustomCardId";
import { formatCustomKeywordToken } from "@aegis/shared/customCards/formatCustomKeywordToken";
import { customKeywordRegistry } from "@/customCards/builds/customKeywordRegistry";
import { EffectText } from "@/game/EffectText";
import { formatResolvedKeyword } from "@/game/keywordDisplay";
import { keywordReminder } from "@/game/keywordReminders";
import { I18nProvider } from "@/i18n/I18nProvider";

const customBuild = { setId: "K7M4Q2XP", build: 41 };
const token = formatCustomKeywordToken({ customBuild, keywordId: "berserk-id" });
const reminder = "This Digimon hits harder.";

customKeywordRegistry.register({
  customBuild,
  keywords: [{ keywordId: "berserk-id", name: "Berserk", reminder, effects: [] }],
});

afterEach(cleanup);

it("names and explains a set keyword that the match reports as a token", () => {
  expect(formatResolvedKeyword(token)).toBe("Berserk");
  expect(keywordReminder(token, (key) => key)).toBe(reminder);
});

it.each([
  {
    source: "printed on a card of the set",
    text: "＜Berserk＞",
    cardId: formatCustomCardId({ ...customBuild, cardNumber: 1 }),
  },
  { source: "gained by any other card", text: `＜${token}＞`, cardId: undefined },
])("explains a set keyword $source when the player opens it", ({ text, cardId }) => {
  render(
    <I18nProvider>
      <EffectText inspector text={text} cardId={cardId} />
    </I18nProvider>,
  );
  fireEvent.click(screen.getByText("＜Berserk＞"));
  expect(screen.getByText(reminder)).toBeTruthy();
});

it("does not explain the same word on a card outside the set", () => {
  render(
    <I18nProvider>
      <EffectText inspector text="＜Berserk＞" cardId="BT1-010" />
    </I18nProvider>,
  );
  expect(screen.queryByRole("button")).toBeNull();
});
