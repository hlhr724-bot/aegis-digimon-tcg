import { useLayoutEffect, useState, type CSSProperties } from "react";

const NOTICE_BAND_SELECTOR = '.narration-slot[data-slot="narration"]';
const NOTICE_PLATE_SELECTOR = ".match-notice, .card-move-strip";
const NOTICE_CONTROL_SELECTOR = ".narration-peek, .narration-slot__peek, .narration-slot__more";
const PLATE_CORNER_PX = 12.8;

type Hole = { left: number; top: number; right: number; bottom: number; corner: number };

function getNoticeHoles(band: HTMLElement): Hole[] {
  const notices = [...band.querySelectorAll<HTMLElement>(`${NOTICE_PLATE_SELECTOR}, ${NOTICE_CONTROL_SELECTOR}`)];
  return (notices.length > 0 ? notices : [band]).flatMap((element) => {
    const bounds = element.getBoundingClientRect();
    if (bounds.width <= 0 || bounds.height <= 0) {
      return [];
    }
    return {
      left: Math.max(0, Math.ceil(bounds.left)),
      top: Math.max(0, Math.ceil(bounds.top)),
      right: Math.min(window.innerWidth, Math.floor(bounds.right)),
      bottom: Math.min(window.innerHeight, Math.floor(bounds.bottom)),
      corner: element.matches(NOTICE_PLATE_SELECTOR) ? PLATE_CORNER_PX : 0,
    };
  });
}

function getViewportWithHoles(holes: readonly Hole[]): string {
  const paths = holes.map(
    ({ left, top, right, bottom, corner }) =>
      `${left}px ${top}px, ${right - corner}px ${top}px, ${right}px ${top + corner}px, ${right}px ${bottom}px, ${left}px ${bottom}px, ${left}px ${top}px, 0 0`,
  );
  return `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${paths.join(", ")})`;
}

/**
 * Cuts each phone notice out of a modal backdrop. The band lives inside the board's
 * stacking context, so no z-index lifts it over a backdrop portalled to the body. A
 * clip-path also removes the hole from hit testing: the band stays readable and tappable
 * while the rest of the board stays behind the backdrop. The band only opens notices.
 */
export function useNoticeBandPassThrough(): CSSProperties | undefined {
  const [clipPath, setClipPath] = useState<string>();
  useLayoutEffect(() => {
    let frame = 0;
    let previous: string | undefined;
    function measure() {
      frame = requestAnimationFrame(measure);
      const band = document.querySelector<HTMLElement>(NOTICE_BAND_SELECTOR);
      const holes = band ? getNoticeHoles(band) : [];
      const next = holes.length > 0 ? getViewportWithHoles(holes) : undefined;
      if (next === previous) return;
      previous = next;
      setClipPath(next);
    }
    measure();
    return () => cancelAnimationFrame(frame);
  }, []);
  return clipPath ? { clipPath } : undefined;
}
