import type { ReactNode } from "react";
import "@/customCards/components/chip.css";

type Props = {
  children: ReactNode;
  selected?: boolean;
  count?: number;
  leading?: ReactNode;
  disabled?: boolean;
  onClick: () => void;
};

export function Chip({ children, selected = false, count, leading, disabled, onClick }: Props) {
  return (
    <button type="button" className="cc-chip" aria-pressed={selected} disabled={disabled} onClick={onClick}>
      {leading}
      <span>{children}</span>
      {count === undefined ? null : <b>{count}</b>}
    </button>
  );
}
