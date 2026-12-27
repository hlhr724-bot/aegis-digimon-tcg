import { useId, type ReactNode } from "react";

type Props = {
  title: string;
  titleHidden?: boolean;
  children: ReactNode;
};

export function MatchSettingsGroup({ title, titleHidden = false, children }: Props) {
  const titleId = useId();
  return (
    <section className="game-arena-settings__group" aria-labelledby={titleId}>
      <h3 id={titleId} className={titleHidden ? "aegis-sr-only" : "game-arena-settings__title"}>
        {title}
      </h3>
      <div className="game-arena-settings__panel">{children}</div>
    </section>
  );
}
