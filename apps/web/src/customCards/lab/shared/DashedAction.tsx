import type { ReactNode } from "react";
import { Icons } from "@/design/icons";
import "@/customCards/lab/shared/lab.css";

type Props = { title: string; hint?: ReactNode; className?: string; onClick: () => void };

export function DashedAction({ title, hint, className, onClick }: Props) {
  return (
    <button type="button" className={`cc-dashed-action${className ? ` ${className}` : ""}`} onClick={onClick}>
      <span className="cc-dashed-action__icon">
        <Icons.Plus size={22} />
      </span>
      <span className="cc-dashed-action__copy">
        <b>{title}</b>
        {hint ? <small>{hint}</small> : null}
      </span>
    </button>
  );
}
