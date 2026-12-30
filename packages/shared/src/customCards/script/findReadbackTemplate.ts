import { customScriptReadbackMessages } from "#shared/customCards/script/customScriptReadbackMessages";
import type { ScriptObject } from "#shared/customCards/script/ScriptValue";

const PREFIX = "customCards.readback.";

export interface ReadbackTemplate {
  key: string;
  placeholders: string[];
}

function buildTemplateIndex(): ReadonlyMap<string, ReadbackTemplate[]> {
  const index = new Map<string, ReadbackTemplate[]>();
  for (const [fullKey, message] of Object.entries(customScriptReadbackMessages)) {
    const key = fullKey.slice(PREFIX.length).replace(/(?:Negative|Positive)?(?:One|Other)?$/, "");
    const base = key.split(".with.")[0] ?? key;
    const placeholders = [...message.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? "");
    const templates = index.get(base) ?? [];
    if (!templates.some((template) => template.key === key)) {
      templates.push({ key, placeholders });
    }
    index.set(base, templates);
  }
  return index;
}

const templatesByBase = buildTemplateIndex();

function getBases({ familyName, variantName }: { familyName: string; variantName: string }): string[] {
  const parts = variantName === "" ? [] : variantName.split("/");
  return [...parts.map((_, index) => [familyName, ...parts.slice(0, parts.length - index)].join(".")), familyName];
}

type Params = { familyName: string; variantName: string; value: ScriptObject };

export function findReadbackTemplate({ familyName, variantName, value }: Params): ReadbackTemplate | undefined {
  for (const base of getBases({ familyName, variantName })) {
    const fitting = (templatesByBase.get(base) ?? []).filter(({ placeholders }) =>
      placeholders.every((placeholder) => Object.hasOwn(value, placeholder)),
    );
    if (fitting.length > 0) {
      return fitting.reduce((best, template) =>
        template.placeholders.length > best.placeholders.length ? template : best,
      );
    }
  }
  return undefined;
}
