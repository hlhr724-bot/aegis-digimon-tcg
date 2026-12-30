import type { CustomBuildSummary } from "@aegis/shared/customCards/CustomBuildContracts";
import { CustomBuildKind } from "@aegis/shared/customCards/CustomBuildKind";

export function createBuildSummary(overrides: Partial<CustomBuildSummary> = {}): CustomBuildSummary {
  return {
    setId: "K7M4Q2XP",
    build: 3,
    version: 3,
    kind: CustomBuildKind.PUBLISHED.value,
    notes: "",
    cardCount: 2,
    manualCount: 1,
    byteSize: 1_024,
    createdAt: Date.UTC(2026, 11, 21),
    ...overrides,
  };
}
