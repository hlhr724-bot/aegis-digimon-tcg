import type { RefObject } from "react";
import { Icons } from "@/design/icons";
import { useContentBelow } from "@/game/overlay/choice/useContentBelow";
import { useTranslation } from "@/i18n/useTranslation";

const PAGE_FRACTION = 0.8;

type Params = { listRef: RefObject<HTMLElement | null>; revision: number };

export function ContentBelowCue({ listRef, revision }: Params) {
  const { t } = useTranslation();
  const contentBelow = useContentBelow(listRef, revision);
  if (!contentBelow) return null;
  const scrollOnePage = () => {
    const list = listRef.current;
    list?.scrollBy({ top: list.clientHeight * PAGE_FRACTION, behavior: "smooth" });
  };
  return (
    <button
      type="button"
      className="decision-overlay__content-cue"
      aria-label={t("overlay.moreCardsBelow")}
      onClick={scrollOnePage}
    >
      <Icons.ChevronDown size={20} />
    </button>
  );
}
