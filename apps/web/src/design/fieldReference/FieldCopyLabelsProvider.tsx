import { useMemo, type ReactNode } from "react";
import { FieldCopyLabelsContext } from "@/design/fieldReference/FieldCopyLabelsContext";

type Props = { labels: ReadonlyMap<string, string>; children: ReactNode };

export function FieldCopyLabelsProvider({ labels, children }: Props) {
  const serialized = JSON.stringify([...labels]);
  const stableLabels = useMemo(() => new Map<string, string>(JSON.parse(serialized)), [serialized]);
  return <FieldCopyLabelsContext.Provider value={stableLabels}>{children}</FieldCopyLabelsContext.Provider>;
}
