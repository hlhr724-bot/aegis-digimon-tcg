import type { ReactNode } from "react";
import "@/customCards/components/chip.css";

type Props = { label: string; scrollable?: boolean; children: ReactNode };

export function ChipRow({ label, scrollable = false, children }: Props) {
  return (
    <div className="cc-chip-row" role="group" aria-label={label} data-scrollable={scrollable || undefined}>
      {children}
    </div>
  );
}
