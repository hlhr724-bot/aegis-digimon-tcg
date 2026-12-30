import type { CustomSetSummary } from "@aegis/shared/customCards/CustomSetContracts";
import { CardColor } from "@aegis/shared/schema/enums";
import { createBuildSummary } from "@/customCards/lab/testkit/createBuildSummary";

export function createSetSummary(overrides: Partial<CustomSetSummary> = {}): CustomSetSummary {
  const setId = overrides.setId ?? "K7M4Q2XP";
  return {
    setId,
    setCode: "TBR",
    name: "Tidebreak Relay",
    description: "",
    authorName: "Marlowe",
    coverImageHash: null,
    iconImageHash: null,
    colors: [CardColor.Blue],
    lastPlayedAt: null,
    latestBuild: createBuildSummary({ setId }),
    ...overrides,
  };
}
