import type { CustomKeywordContents } from "#shared/customCards/CustomKeywordContracts";

type Params = Pick<CustomKeywordContents, "name" | "reminder">;

export function formatCustomKeywordText({ name, reminder }: Params): string {
  return reminder === "" ? `＜${name}＞` : `＜${name}＞ (${reminder})`;
}
