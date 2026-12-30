import { useContext } from "react";
import { FieldCopyLabelsContext } from "@/design/fieldReference/FieldCopyLabelsContext";
import { formatFieldReference } from "@/design/fieldReference/formatFieldReference";
import { useFieldReferenceVisible } from "@/design/fieldReference/useFieldReferenceVisible";

type BoardFieldReferences = { full: string; short: string | undefined; visible: boolean };

export function useBoardFieldReferences(permanentIds: readonly string[]): BoardFieldReferences {
  const showsPermanentIds = useFieldReferenceVisible();
  const copyLabels = useContext(FieldCopyLabelsContext);
  if (showsPermanentIds) {
    const references = permanentIds.map(formatFieldReference);
    return {
      full: references.join(", "),
      short: references.length > 1 ? `${references[0]} +${references.length - 1}` : references[0],
      visible: true,
    };
  }
  const full = permanentIds
    .map((permanentId) => copyLabels.get(permanentId) ?? formatFieldReference(permanentId))
    .join(", ");
  return { full, short: full, visible: permanentIds.some((permanentId) => copyLabels.has(permanentId)) };
}
