// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { installPrompt } from "@/install/installPrompt";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1";

function offerInstall() {
  const prompt = vi.fn<() => Promise<unknown>>(async () => undefined);
  const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), { prompt });
  window.dispatchEvent(event);
  return { prompt, event };
}

installPrompt.listen(window);

afterEach(() => {
  window.dispatchEvent(new Event("appinstalled"));
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("app installation", () => {
  it("offers the browser prompt once and hides it after use", async () => {
    expect(installPrompt.getAvailability()).toBe("none");
    const { prompt, event } = offerInstall();
    expect(event.defaultPrevented).toBe(true);
    expect(installPrompt.getAvailability()).toBe("prompt");
    await installPrompt.open();
    expect(prompt).toHaveBeenCalledOnce();
    expect(installPrompt.getAvailability()).toBe("none");
    await installPrompt.open();
    expect(prompt).toHaveBeenCalledOnce();
  });

  it("stops offering once the app is installed", () => {
    offerInstall();
    window.dispatchEvent(new Event("appinstalled"));
    expect(installPrompt.getAvailability()).toBe("none");
  });

  it("shows the manual steps on iOS, but not inside the installed app", () => {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue(IPHONE);
    expect(installPrompt.getAvailability()).toBe("iosSteps");
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    expect(installPrompt.getAvailability()).toBe("none");
  });
});
