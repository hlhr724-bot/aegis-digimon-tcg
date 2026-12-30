import { type ReactNode, useId, useRef } from "react";
import { Popover } from "radix-ui";
import "@/customCards/editor/effects/effects.css";

type Props = { anchor: HTMLElement; title: string; eyebrow: string; onClose: () => void; children: ReactNode };

export function ValuePopover({ anchor, title, eyebrow, onClose, children }: Props) {
  const titleId = useId();
  const anchorRef = useRef(anchor);
  return (
    <Popover.Root open onOpenChange={onClose}>
      <Popover.Anchor virtualRef={anchorRef} />
      <Popover.Portal>
        <Popover.Content
          className="cc-value-popover"
          aria-labelledby={titleId}
          align="start"
          sideOffset={6}
          collisionPadding={12}
          onOpenAutoFocus={(event) => {
            const input = event.target instanceof HTMLElement ? event.target.querySelector("input") : null;
            if (input) {
              event.preventDefault();
              input.focus();
              input.select();
            }
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            anchor.focus();
          }}
        >
          <header>
            <h3 id={titleId}>{title}</h3>
            <small>{eyebrow}</small>
          </header>
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
