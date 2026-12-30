import { useId, type ReactNode } from "react";
import "@/customCards/editor/details/details.css";

type Props = { title: string; children: ReactNode };

export function FormSection({ title, children }: Props) {
  const id = useId();
  return (
    <section className="cc-form-section" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      <div>{children}</div>
    </section>
  );
}
