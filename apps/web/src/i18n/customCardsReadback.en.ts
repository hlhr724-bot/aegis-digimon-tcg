import { customScriptReadbackMessages } from "@aegis/shared/customCards/script/customScriptReadbackMessages";

type ReadbackKey = `customCards.readback.${string}`;

export const customCardsReadbackEn = customScriptReadbackMessages as Readonly<Record<ReadbackKey, string>>;
