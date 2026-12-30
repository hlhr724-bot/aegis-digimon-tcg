import { customScriptReadbackMessages } from "#shared/customCards/script/customScriptReadbackMessages";

export function getReadbackMessageKey(name: string): string | undefined {
  const key = `customCards.readback.${name}`;
  return Object.hasOwn(customScriptReadbackMessages, key) ? key : undefined;
}
