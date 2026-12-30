import type { ReactNode } from "react";
import "@/customCards/components/emptyState.css";

type Props = {
  title: string;
  body?: ReactNode;
  actions?: ReactNode;
  illustration?: string;
  compact?: boolean;
};

export function EmptyState({ title, body, actions, illustration, compact = false }: Props) {
  return (
    <section className="cc-empty-state" data-compact={compact || undefined}>
      {illustration ? <img className="cc-empty-state__art" src={illustration} alt="" /> : null}
      <div className="cc-empty-state__copy">
        <h2>{title}</h2>
        {body ? <p>{body}</p> : null}
        {actions ? <div className="cc-empty-state__actions">{actions}</div> : null}
      </div>
    </section>
  );
}
