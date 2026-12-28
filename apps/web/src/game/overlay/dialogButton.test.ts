import { expect, it } from "vitest";
import { readRelative } from "@/game/style/stylesheetSource";

it.each([
  "../overlay/dialogButton.css",
  "../overlay/phonePrompt.css",
  "../overlay/choice/decisionDigivolveCostChoice.css",
])("takes the button colors in %s from the player's theme", (path) => {
  expect(readRelative(path)).not.toMatch(/(--key(-light|-text)?|background): #/);
});

it("fills the selected answer preset with the theme's accent", () => {
  expect(readRelative("decisionPrompts.css")).toMatch(
    /\.trigger-chooser__preset-option\[aria-pressed="true"\] \{[^}]*background: var\(--ds-game-accent,/,
  );
});
