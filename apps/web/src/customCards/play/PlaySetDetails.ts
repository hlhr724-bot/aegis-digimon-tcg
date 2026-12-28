import type { CustomBuildSummary } from "@aegis/shared/customCards/CustomBuildContracts";
import type { CardColor } from "@aegis/shared/schema/enums";

export type PlaySetDetails = {
  setId: string;
  name: string;
  authorName: string;
  colors: CardColor[];
  builds: CustomBuildSummary[];
  usedBuild: number | undefined;
};
