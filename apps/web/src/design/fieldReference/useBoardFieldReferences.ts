import { useContext } from "react";
import { FieldCopyLabelsContext } from "@/design/fieldReference/FieldCopyLabelsContext";
import { formatFieldReference } from "@/design/fieldReference/formatFieldReference";
import { useFieldReferenceVisible } from "@/design/fieldReference/useFieldReferenceVisible";

type BoardFieldReferences = { references: string[]; visible: boolean };

export function useBoardFieldReferences(permanentIds: readonly string[]): BoardFieldReferences {
  const showsPermanentIds = useFieldReferenceVisible();
  const copyLabels = useContext(FieldCopyLabelsContext);
  if (showsPermanentIds) {
    return { references: permanentIds.map(formatFieldReference), visible: true };
  }
  return {
    references: permanentIds.map((permanentId) => copyLabels.get(permanentId) ?? formatFieldReference(permanentId)),
    visible: permanentIds.some((permanentId) => copyLabels.has(permanentId)),
  };
}
