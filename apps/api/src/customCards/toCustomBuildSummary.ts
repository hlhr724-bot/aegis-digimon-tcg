import type { CustomBuildSummary } from "@aegis/shared/customCards/CustomBuildContracts";
import type { CustomBuildKind } from "@aegis/shared/customCards/CustomBuildKind";

export type CustomBuildSummaryRow = {
  set_id: string;
  build: number;
  kind: CustomBuildKind;
  version: number | null;
  notes: string;
  card_count: number;
  manual_count: number;
  byte_size: number;
  created_at: string;
};

export function toCustomBuildSummary(row: CustomBuildSummaryRow): CustomBuildSummary {
  return {
    setId: row.set_id,
    build: row.build,
    kind: row.kind,
    version: row.version,
    notes: row.notes,
    cardCount: row.card_count,
    manualCount: row.manual_count,
    byteSize: row.byte_size,
    createdAt: Number(row.created_at),
  };
}
