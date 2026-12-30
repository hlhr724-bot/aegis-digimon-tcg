import { customScriptReadbackMessages } from "@aegis/shared/customCards/script/customScriptReadbackMessages";
import { describe, expect, it } from "vitest";
import { listActionChoices } from "@/customCards/editor/effects/listActionChoices";
import { rankActionChoices } from "@/customCards/editor/effects/rankActionChoices";
import { customCardsEditorEn } from "@/i18n/customCardsEditor.en";
import type { TranslationKey } from "@/i18n/translationTypes";

const names: Partial<Record<TranslationKey, string>> = customCardsEditorEn;
const choices = listActionChoices({ messages: customScriptReadbackMessages, t: (key) => names[key] ?? key });

const rank = (sentence?: string) => rankActionChoices({ choices, sentence });

describe("offering actions that share words with the sentence", () => {
  it.each([
    ["Delete a sleepy Digimon.", ["Delete"]],
    ["Everybody draws until they are happy.", ["Draw"]],
    [
      "[When Attacking] Suspend every sleepy Digimon, then delete a lazy one and gain some memory.",
      ["Suspend", "Delete", "GainMemory"],
    ],
  ])("offers the actions of “%s” first", (sentence, expected) => {
    const first = rank(sentence).matches.slice(0, expected.length);
    expect(first.map(({ value }) => value)).toEqual(expected);
  });

  it("keeps every action exactly once", () => {
    const { matches, others } = rank("Delete 1 Digimon, draw 1 card, gain memory and suspend a Tamer.");
    expect([...matches, ...others].map(({ value }) => value).sort()).toEqual(choices.map(({ value }) => value).sort());
  });

  it.each([undefined, "Everyone sings a loud song.", "Your opponent's Digimon"])(
    "offers no match for %s",
    (sentence) => {
      expect(rank(sentence).matches).toEqual([]);
    },
  );
});
