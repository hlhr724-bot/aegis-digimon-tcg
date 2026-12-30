import type { CustomBuildSummary } from "@aegis/shared/customCards/CustomBuildContracts";
import type { CustomBuildReference } from "@aegis/shared/customCards/CustomBuildReference";
import type { CustomSetIdentity } from "@/customCards/builds/CustomSetIdentity";

export type CustomDeckSet = CustomSetIdentity & {
  customBuild: CustomBuildReference;
  build: Pick<CustomBuildSummary, "build" | "version"> | null;
  cardNumbers: ReadonlySet<number>;
};
