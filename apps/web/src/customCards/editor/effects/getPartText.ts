import { createReadbackReader } from "@aegis/shared/customCards/script/createReadbackReader";
import type { ScriptNode } from "@aegis/shared/customCards/script/checkScriptGrammar";
import { getReadbackText } from "@/customCards/editor/effects/getReadbackText";
import type { ReadbackMessages } from "@/customCards/editor/effects/ReadbackMessages";

type Params = { node: ScriptNode; key?: string; messages: ReadbackMessages };

export function getPartText({ node, key, messages }: Params): string {
  const reader = createReadbackReader(node);
  return getReadbackText({ segments: key === undefined ? reader.readNode() : reader.readKey(key), messages });
}
