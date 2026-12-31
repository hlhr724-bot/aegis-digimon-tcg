import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { listCustomScriptActions } from "@aegis/shared/customCards/script/listCustomScriptActions";
import { validateCustomScript } from "@aegis/shared/customCards/script/validateCustomScript";
import { describe, expect, it } from "vitest";
import { createExampleEffect } from "@/customCards/editor/effects/createExampleEffect";

const SENTENCES = [
  { section: CustomTextSection.EFFECT.value, text: "[On Play][Once Per Turn] Everyone sings.", trigger: "OnPlay" },
  { section: CustomTextSection.EFFECT.value, text: "[Your Turn] Everyone sings.", trigger: "YourTurn" },
  { section: CustomTextSection.EFFECT.value, text: "Everyone sings.", trigger: "OnPlay" },
  { section: CustomTextSection.INHERITED.value, text: "[When Attacking] Everyone sings.", trigger: "WhenAttacking" },
  { section: CustomTextSection.SECURITY.value, text: "Everyone sings.", trigger: "Security" },
  { section: CustomTextSection.EFFECT.value, text: "[Rule] Everyone sings.", trigger: "Rule" },
];

describe("createExampleEffect", () => {
  it.each(SENTENCES)("writes a script that Aegis accepts for $section: $text", ({ trigger, ...sentence }) => {
    const refused = listCustomScriptActions().flatMap(({ kind, action }) => {
      const effect = createExampleEffect({ sentence, action });
      expect(effect).toMatchObject({ trigger, description: sentence.text, actions: [action] });
      return validateCustomScript({ effects: [effect], coverage: "full", residual: [] }).isValid ? [] : [kind];
    });
    expect(refused).toEqual([]);
  });
});
