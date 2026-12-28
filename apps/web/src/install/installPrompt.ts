import { useSyncExternalStore } from "react";
import { InstallAvailability } from "@/install/InstallAvailability";

type InstallPromptEvent = Event & { prompt: () => Promise<unknown> };

function isInstallPromptEvent(event: Event): event is InstallPromptEvent {
  return "prompt" in event && typeof event.prompt === "function";
}

function isInstalledApp(): boolean {
  return (
    window.matchMedia?.("(display-mode: standalone), (display-mode: fullscreen)").matches === true ||
    ("standalone" in navigator && navigator.standalone === true)
  );
}

function isIosBrowser(): boolean {
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

class InstallPrompt {
  private promptEvent: InstallPromptEvent | undefined;
  private readonly listeners = new Set<() => void>();

  listen(target: Window): void {
    target.addEventListener("beforeinstallprompt", (event) => {
      if (isInstallPromptEvent(event)) {
        event.preventDefault();
        this.setPromptEvent(event);
      }
    });
    target.addEventListener("appinstalled", () => this.setPromptEvent(undefined));
  }

  readonly getAvailability = (): InstallAvailability => {
    if (isInstalledApp()) {
      return InstallAvailability.NONE.value;
    }
    if (this.promptEvent) {
      return InstallAvailability.PROMPT.value;
    }
    return isIosBrowser() ? InstallAvailability.IOS_STEPS.value : InstallAvailability.NONE.value;
  };

  useAvailability(): InstallAvailability {
    return useSyncExternalStore(this.subscribe, this.getAvailability, () => InstallAvailability.NONE.value);
  }

  async open(): Promise<void> {
    const event = this.promptEvent;
    this.setPromptEvent(undefined);
    await event?.prompt();
  }

  private readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private setPromptEvent(event: InstallPromptEvent | undefined): void {
    this.promptEvent = event;
    for (const listener of this.listeners) {
      listener();
    }
  }
}

export const installPrompt = new InstallPrompt();
