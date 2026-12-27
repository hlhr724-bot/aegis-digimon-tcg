// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it } from "vitest";
import { I18nProvider } from "../../../i18n";
import { DecisionOverlay } from "./DecisionOverlay";

beforeEach(() => localStorage.setItem("aegis.locale", "en"));
afterEach(() => {
  cleanup();
  document.body.replaceChildren();
});

async function readBackdropClipPath(): Promise<string> {
  render(
    <I18nProvider>
      <DecisionOverlay
        request={{ decisionId: "activation", seat: 0, kind: "optional", promptText: "Activate this effect?" }}
        candidates={[]}
        picks={[]}
        onTogglePick={() => undefined}
        onRespond={() => undefined}
      />
    </I18nProvider>,
  );
  await act(async () => {
    await new Promise((resolve) => requestAnimationFrame(resolve));
  });
  return document.querySelector<HTMLElement>(".decision-overlay-backdrop")!.style.clipPath;
}

function createBox(className: string, left: number, top: number, right: number, bottom: number): HTMLElement {
  const box = document.createElement("div");
  box.className = className;
  box.getBoundingClientRect = () =>
    ({ left, top, right, bottom, width: right - left, height: bottom - top }) as DOMRect;
  return box;
}

it("cuts the phone notice band out of a pending activation's backdrop, so a tap reaches it", async () => {
  const band = createBox("narration-slot", 8, 48, 382, 112);
  band.dataset.slot = "narration";
  band.append(createBox("narration-peek", 8, 48, 382, 112));
  document.body.append(band);
  expect(await readBackdropClipPath()).toContain("8px 48px, 382px 48px, 382px 48px, 382px 112px, 8px 112px");
});

it("keeps the board dimmed beside notices narrower than the band", async () => {
  const band = createBox("narration-slot", 8, 48, 382, 174);
  band.dataset.slot = "narration";
  band.append(createBox("match-notice", 8, 48, 382, 114), createBox("card-move-strip", 8, 122, 265, 174));
  document.body.append(band);
  const clipPath = await readBackdropClipPath();
  expect(clipPath).toContain("382px 114px, 8px 114px");
  expect(clipPath).toContain("265px 174px, 8px 174px");
  expect(clipPath).not.toContain("382px 174px");
});
