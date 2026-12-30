import type { CustomBuildReference } from "@aegis/shared/customCards/CustomBuildReference";
import type { CustomDeckContents } from "@aegis/shared/customCards/CustomDeckContracts";
import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";

export type CustomDeckSource = {
  setId: string;
  deckId: string;
  savedContents?: CustomDeckContents;
  publishedBuild?: CustomBuildReference;
  draftSet?: OwnCustomSet;
};
