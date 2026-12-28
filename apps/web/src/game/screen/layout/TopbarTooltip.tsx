import { createPortal } from "react-dom";
import { type ButtonHTMLAttributes, type MouseEvent } from "react";
import { useAnchoredTooltip } from "../../useAnchoredTooltip";

export type TopbarTooltipId =
  | "log"
  | "feedback"
  | "chat"
  | "friends"
  | "fullscreen"
  | "skip"
  | "look"
  | "leave"
  | "reset";

export function useTopbarTooltip() {
  const tooltip = useAnchoredTooltip<TopbarTooltipId>({ preferAbove: false });
  function describe(
    id: TopbarTooltipId,
    text: string,
    onActivate?: (event: MouseEvent<HTMLButtonElement>) => void,
  ): ButtonHTMLAttributes<HTMLButtonElement> {
    return {
      "aria-label": text,
      "aria-describedby": tooltip.open?.id === id ? tooltip.tooltipId : undefined,
      onMouseEnter: (event) => tooltip.show(id, event.currentTarget),
      onMouseLeave: tooltip.closeSoon,
      onClick: (event) => {
        tooltip.close();
        onActivate?.(event);
      },
      onFocus: (event) => {
        if (!event.currentTarget.matches(":focus-visible")) return;
        tooltip.show(id, event.currentTarget);
      },
      onBlur: tooltip.closeSoon,
    };
  }
  return { ...tooltip, describe };
}

export function TopbarTooltip({
  tooltip,
  text,
}: {
  tooltip: ReturnType<typeof useTopbarTooltip>;
  text: string | undefined;
}) {
  if (!tooltip.open || !text) return null;
  return createPortal(
    <span
      id={tooltip.tooltipId}
      role="tooltip"
      className="game-anchored-tooltip"
      data-above={tooltip.open.above}
      style={{ left: tooltip.open.left, top: tooltip.open.top }}
      onMouseEnter={tooltip.cancelClose}
      onMouseLeave={tooltip.closeSoon}
    >
      {text}
    </span>,
    document.body,
  );
}
