import { describe, expect, it } from "vitest";
import { collectKeywordReminders } from "#api/customCards/suggestion/collectKeywordReminders";
import { readClauseTemplate } from "#api/customCards/suggestion/readClauseTemplate";

const reminders = new Set(collectKeywordReminders(["＜Draw 1＞ (Draw 1 card from your deck)."]));

describe("reading a clause as a template", () => {
  it("ignores case, spacing, brackets, quotes and line breaks", () => {
    const official = readClauseTemplate({
      text: "[On Play] 1 of your opponent's Digimon gains ＜Blocker＞.",
      reminders,
    });
    const typed = readClauseTemplate({
      text: "【on play】  1 of your OPPONENT’S\nDigimon gains <Blocker>",
      reminders,
    });
    expect(typed).toEqual(official);
  });

  it("turns numbers and bracketed names into slots and keeps timing labels", () => {
    expect(
      readClauseTemplate({ text: "[Main] [Once Per Turn] Add 2 cards with the [Ice-Snow] trait.", reminders }),
    ).toEqual({
      template: "[main][once per turn]add # cards with the[*]trait",
      values: [2, "Ice-Snow"],
    });
  });

  it("drops an official keyword reminder but keeps any other text in parentheses", () => {
    const plain = readClauseTemplate({ text: "[On Play] <Draw 1>", reminders });
    expect(readClauseTemplate({ text: "[On Play] <Draw 1> (Draw 1 card from your deck).", reminders })).toEqual(plain);
    expect(
      readClauseTemplate({ text: "[On Play] <Draw 1> (Then your opponent loses the game).", reminders }).template,
    ).not.toBe(plain.template);
  });
});
