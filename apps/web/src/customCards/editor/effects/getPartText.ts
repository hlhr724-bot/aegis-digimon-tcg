import { createReadbackReader } from "@aegis/shared/customCards/script/createReadbackReader";
import type { ScriptNode } from "@aegis/shared/customCards/script/checkScriptGrammar";
import { getPartSegments } from "@/customCards/editor/effects/getPartSegments";
import { getReadbackText } from "@/customCards/editor/effects/getReadbackText";
import type { ReadbackMessages } from "@/customCards/editor/effects/ReadbackMessages";

type Params = { node: ScriptNode; key?: string; messages: ReadbackMessages };

export function getPartText({ node, key, messages }: Params): string {
  const reader = createReadbackReader(node);
  if (key === undefined) {
    return getReadbackText({ segments: reader.readNode(), messages });
  }
  const segments = reader.readKey(key);
  const isNumber = typeof node.value[key] === "number";
  return getReadbackText({ segments: isNumber ? segments : getPartSegments({ key, segments }), messages });
}
