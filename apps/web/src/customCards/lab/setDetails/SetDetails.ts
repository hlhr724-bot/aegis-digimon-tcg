import type { CreateCustomSetRequest } from "@aegis/shared/customCards/CustomSetContracts";
import type { TranslationKey } from "@/i18n/translationTypes";

export type SetDetails = CreateCustomSetRequest;

export type SetDetailsErrors = Partial<Record<"name" | "setCode", TranslationKey>>;
