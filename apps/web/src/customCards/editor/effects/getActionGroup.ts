import type { ScriptNode } from "@aegis/shared/customCards/script/checkScriptGrammar";
import { createReadbackReader } from "@aegis/shared/customCards/script/createReadbackReader";
import type { CustomScriptPath } from "@aegis/shared/customCards/script/CustomScriptProblem";
import type {
  CustomScriptActionReadback,
  ReadbackSegment,
} from "@aegis/shared/customCards/script/CustomScriptReadback";

type Params = {
  action: CustomScriptActionReadback;
  nodes: readonly ScriptNode[];
};

type ActionList = {
  listPath: CustomScriptPath;
  actions: CustomScriptActionReadback[];
  isAlternative: boolean;
};

type ActionGroup = {
  heading: ReadbackSegment[][];
  lists: ActionList[];
};

export function getActionGroup({ action, nodes }: Params): ActionGroup | undefined {
  const node = nodes.find(({ path }) => path.join(".") === action.path.join("."));
  if (!node || (action.kind !== "ConditionalBranch" && action.kind !== "CostGatedBlock")) {
    return undefined;
  }
  const reader = createReadbackReader(node);
  const heading: ReadbackSegment[][] = [];
  if (node.value.condition) {
    heading.push([
      { type: "text", key: "customCards.editor.action.if", params: { condition: reader.readKey("condition") } },
    ]);
  }
  const keys = action.kind === "ConditionalBranch" ? ["ifTrue", "ifFalse"] : ["actions"];
  const lists: ActionList[] = [];
  for (const key of keys) {
    const children = node.value[key];
    if (!Array.isArray(children)) {
      continue;
    }
    const listPath = [...action.path, key];
    const actions = nodes
      .filter(
        ({ path }) => path.length === listPath.length + 1 && listPath.every((part, index) => path[index] === part),
      )
      .map((child) => ({
        kind: String(child.value.kind),
        path: child.path,
        segments: createReadbackReader(child).readNode(),
      }));
    if (actions.length !== children.length) {
      return undefined;
    }
    lists.push({ listPath, actions, isAlternative: key === "ifFalse" });
  }
  for (const { path, segments } of reader.readRemaining()) {
    const key = String(path.at(-1));
    if (key !== "kind" && !keys.includes(key)) {
      heading.push(segments);
    }
  }
  return { heading, lists };
}
