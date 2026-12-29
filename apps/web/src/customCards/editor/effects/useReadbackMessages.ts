import { useMemo } from "react";
import { customScriptReadbackMessages } from "@aegis/shared/customCards/script/customScriptReadbackMessages";
import type { ReadbackMessages } from "@/customCards/editor/effects/ReadbackMessages";
import type { TranslationKey } from "@/i18n/translationTypes";
import { useTranslation } from "@/i18n/useTranslation";

export function useReadbackMessages(): ReadbackMessages {
  const { t } = useTranslation();
  return useMemo(
    () => ({
      ...Object.fromEntries(Object.keys(customScriptReadbackMessages).map((key) => [key, t(key as TranslationKey)])),
      "customCards.editor.action.if": t("customCards.editor.action.if", { condition: "{condition}" }),
    }),
    [t],
  );
}
