import type { ReactNode, Ref } from "react";
import type { IconComponent } from "@/design/icons";
import "@/customCards/lab/shared/lab.css";

type Props = {
  title: string;
  count?: number;
  note?: string;
  icon?: IconComponent;
  action?: ReactNode;
  focusRef?: Ref<HTMLElement>;
  children: ReactNode;
};

export function LabSection({ title, count, note, icon: Icon, action, focusRef, children }: Props) {
  return (
    <section className="cc-lab-section" ref={focusRef} tabIndex={focusRef ? -1 : undefined}>
      <header>
        <h2>
          {Icon ? <Icon size={19} /> : null}
          {title}
          {count === undefined ? null : <small>{count}</small>}
        </h2>
        {action}
        {note ? <p>{note}</p> : null}
      </header>
      {children}
    </section>
  );
}
