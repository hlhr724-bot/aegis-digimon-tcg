import { useId, type ReactNode } from "react";

type Props = { title: string; children: ReactNode };

export function SettingsGroup({ title, children }: Props) {
  const titleId = useId();
  return (
    <div className="settings-group" role="group" aria-labelledby={titleId}>
      <h3 id={titleId} className="settings-group__title">
        {title}
      </h3>
      <div className="settings-list">{children}</div>
    </div>
  );
}
