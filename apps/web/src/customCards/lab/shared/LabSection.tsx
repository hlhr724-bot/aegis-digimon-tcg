import type { ReactNode, Ref } from "react";
import "@/customCards/lab/shared/lab.css";

type Props = { title: string; count?: number; note?: string; focusRef?: Ref<HTMLElement>; children: ReactNode };

export function LabSection({ title, count, note, focusRef, children }: Props) {
  return (
    <section className="cc-lab-section" ref={focusRef} tabIndex={focusRef ? -1 : undefined}>
      <header>
        <h2>
          {title}
          {count === undefined ? null : <small>{count}</small>}
        </h2>
        {note ? <p>{note}</p> : null}
      </header>
      {children}
    </section>
  );
}
