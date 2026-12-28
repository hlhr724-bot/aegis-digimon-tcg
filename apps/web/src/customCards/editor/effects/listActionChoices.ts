import { listCustomScriptActions } from "@aegis/shared/customCards/script/listCustomScriptActions";
import { readCustomScript } from "@aegis/shared/customCards/script/readCustomScript";
import type { Action } from "@aegis/shared/effects/ir/actions/action";
import { getReadbackText } from "@/customCards/editor/effects/getReadbackText";
import type { ReadbackMessages } from "@/customCards/editor/effects/ReadbackMessages";

type ActionChoice = { value: string; label: string; action: Action };

const COMMON_KINDS = [
  "Draw",
  "Delete",
  "ModifyDP",
  "GainMemory",
  "Suspend",
  "Unsuspend",
  "PlayWithoutCost",
  "Return",
  "GainKeyword",
  "DeDigivolve",
  "TrashDigivolution",
  "Restrict",
];

function getRank(kind: string): number {
  const index = COMMON_KINDS.indexOf(kind);
  return index === -1 ? COMMON_KINDS.length : index;
}

export function listActionChoices(messages: ReadbackMessages): ActionChoice[] {
  return listCustomScriptActions()
    .sort((first, second) => getRank(first.kind) - getRank(second.kind))
    .map(({ kind, action }) => {
      const { effects } = readCustomScript({ effects: [{ trigger: "Main", actions: [action] }] });
      return {
        value: kind,
        label: getReadbackText({ segments: effects[0]?.actions[0]?.segments ?? [], messages }),
        action,
      };
    });
}
