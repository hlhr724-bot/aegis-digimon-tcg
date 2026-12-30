import { useLayoutEffect, useRef, type RefObject } from "react";
import { PRESENTATION_CHANNEL } from "@aegis/shared/protocol/presentation";
import { InputSource } from "@aegis/shared/protocol/InputSource";
import { MAX_REPORTED_CLICKS, type ClickReport, type ReportedClick } from "@aegis/shared/protocol/ClickReport";
import { describeClickTarget } from "@/game/input/describeClickTarget";
import { isArenaTypingTarget } from "@/game/input/isArenaTypingTarget";
import type { Locale } from "@/i18n/locales";
import type { AegisRoom } from "@/net/client";

type Params = {
  room: AegisRoom | undefined;
  enabled: boolean;
  lastInputSource: RefObject<InputSource | undefined>;
  locale: Locale;
};

type Click = Omit<ReportedClick, "ageMs"> & { at: number };

const REPORT_INTERVAL_MS = 1_000;

export function useClickReports(params: Params): void {
  const latest = useRef(params);
  latest.current = params;
  useLayoutEffect(() => {
    if (!params.enabled) {
      return;
    }
    const clicks: Click[] = [];
    let press: Click | undefined;
    let timer: number | undefined;

    function describe(target: EventTarget | null) {
      return describeClickTarget({ target, locale: latest.current.locale });
    }

    function buildClick(target: EventTarget | null): Click {
      return { at: performance.now(), target: describe(target), source: latest.current.lastInputSource.current };
    }

    function sendClicks() {
      const { room } = latest.current;
      if (clicks.length === 0 || !room?.connection?.isOpen) {
        return;
      }
      const now = performance.now();
      const report: ClickReport = {
        viewport: [window.innerWidth, window.innerHeight],
        clicks: clicks.splice(0).map(({ at, ...click }) => ({ ...click, ageMs: Math.round(now - at) })),
      };
      room.send(PRESENTATION_CHANNEL, { ...report, rollbackRevision: room.state.rollbackRevision });
    }

    function scheduleReport() {
      timer ??= window.setTimeout(() => {
        timer = undefined;
        sendClicks();
        if (clicks.length > 0) {
          scheduleReport();
        }
      }, REPORT_INTERVAL_MS);
    }

    function addClick(click: Click) {
      clicks.push(click);
      if (clicks.length > MAX_REPORTED_CLICKS) {
        clicks.shift();
      }
      scheduleReport();
    }

    function onPointerDown(event: PointerEvent) {
      if (event.button !== 0 || !event.isPrimary) {
        return;
      }
      press = { ...buildClick(event.target), x: Math.round(event.clientX), y: Math.round(event.clientY) };
    }

    function onPointerUp(event: PointerEvent) {
      if (!press || !event.isPrimary) {
        return;
      }
      const releasedOn = describe(document.elementFromPoint(event.clientX, event.clientY));
      addClick(releasedOn === press.target ? press : { ...press, releasedOn });
      press = undefined;
    }

    function onPointerCancel() {
      press = undefined;
    }

    function onKeyDown(event: KeyboardEvent) {
      if ((event.key === "Enter" || event.key === " ") && !event.repeat && !isArenaTypingTarget(event.target)) {
        addClick(buildClick(event.target));
      }
    }

    function onClick(event: MouseEvent) {
      if (!event.isTrusted && latest.current.lastInputSource.current === InputSource.GAMEPAD.value) {
        addClick(buildClick(event.target));
      }
    }

    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("pointerup", onPointerUp, true);
    window.addEventListener("pointercancel", onPointerCancel, true);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("pointerup", onPointerUp, true);
      window.removeEventListener("pointercancel", onPointerCancel, true);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("click", onClick, true);
      window.clearTimeout(timer);
      sendClicks();
    };
  }, [params.enabled]);
}
