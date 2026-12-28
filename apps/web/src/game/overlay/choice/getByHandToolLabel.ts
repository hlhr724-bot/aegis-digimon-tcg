import { byHandWindowEn } from "@/i18n/byHandWindow.en";
import type { Translate } from "@/i18n/translationTypes";

type Params = { label: string; t: Translate };

const TOOL_KEYS = (Object.keys(byHandWindowEn) as (keyof typeof byHandWindowEn)[]).filter((key) =>
  key.startsWith("byHandTool."),
);

export function getByHandToolLabel({ label, t }: Params): string {
  const key = TOOL_KEYS.find((toolKey) => byHandWindowEn[toolKey] === label);
  return key === undefined ? label : t(key);
}
