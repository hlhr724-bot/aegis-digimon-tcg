import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { addCustomScriptEffect } from "@aegis/shared/customCards/script/addCustomScriptEffect";
import type { CustomScriptValidation } from "@aegis/shared/customCards/script/CustomScriptValidation";
import { setCustomScriptValue } from "@aegis/shared/customCards/script/setCustomScriptValue";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import type { EffectTrigger } from "@aegis/shared/effects/ir/triggers";

type Params = { script: CompiledCard; section: CustomTextSection; trigger: EffectTrigger | null };

const KEYWORDS = [{ keyword: "Blocker" }];

export function addSectionEffect({ script, section, trigger }: Params): CustomScriptValidation {
  const added = addCustomScriptEffect({ script, trigger: trigger ?? "Static" });
  const path = ["effects", script.effects.length];
  const changes: { key: string; value: unknown }[] = [
    ...(section === CustomTextSection.INHERITED.value ? [{ key: "isInherited", value: true }] : []),
    ...(section === CustomTextSection.SECURITY.value ? [{ key: "isSecurity", value: true }] : []),
    ...(trigger === null ? [{ key: "keywords", value: KEYWORDS }] : []),
  ];
  return changes.reduce<CustomScriptValidation>(
    (validation, { key, value }) =>
      validation.isValid
        ? setCustomScriptValue({ script: validation.script, path: [...path, key], value })
        : validation,
    added,
  );
}
