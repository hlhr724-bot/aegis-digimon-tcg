import type { CustomCardDefinition } from "@aegis/shared/customCards/CustomCardDefinition";

export type LoadedBuild = { definitions: CustomCardDefinition[]; keywordTokens: string[]; holders: number };

export const loadedCustomBuilds = new Map<string, LoadedBuild>();
