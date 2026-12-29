import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import type { PrintedText } from "@/customCards/editor/draft/ScriptDraft";
import { getPrintedTextKey } from "@/customCards/editor/draft/getPrintedTextKey";

const DRAFT_PREFIX = "draft:";

export type LocalScriptDraft = { text: string; beforeTextEdit?: PrintedText };
type SavedDraft = LocalScriptDraft & { textKey: string };

type CardTarget = { setId: string; cardNumber: number };
type ReadParams = CardTarget & { facts: CustomCardFacts };
type WriteParams = CardTarget & { draft?: SavedDraft };

function getKey({ setId, cardNumber }: CardTarget): string {
  return `aegis.custom-card-script.${setId}.${cardNumber}`;
}

function getPreviousText(input: PrintedText): PrintedText {
  const text: PrintedText = { kind: input.kind, optionName: input.optionName };
  for (const { textKey } of Object.values(CustomTextSection)) {
    text[textKey] = input[textKey];
  }
  return text;
}

export const scriptDraftStorage = {
  read({ facts, ...target }: ReadParams): LocalScriptDraft | undefined {
    try {
      const stored = localStorage.getItem(getKey(target));
      if (!stored) {
        return undefined;
      }
      if (!stored.startsWith(DRAFT_PREFIX)) {
        return { text: stored };
      }
      const saved = JSON.parse(stored.slice(DRAFT_PREFIX.length)) as SavedDraft;
      if (saved.textKey !== getPrintedTextKey(facts) || typeof saved.text !== "string") {
        return undefined;
      }
      if (!saved.beforeTextEdit) {
        return { text: saved.text };
      }
      const previous = saved.beforeTextEdit;
      if (typeof previous !== "object" || typeof previous.kind !== "string") {
        return undefined;
      }
      for (const { textKey } of Object.values(CustomTextSection)) {
        if (previous[textKey] !== undefined && typeof previous[textKey] !== "string") {
          return undefined;
        }
      }
      return { text: saved.text, beforeTextEdit: getPreviousText(previous) };
    } catch {
      return undefined;
    }
  },
  write({ draft, ...target }: WriteParams): void {
    try {
      if (!draft) {
        localStorage.removeItem(getKey(target));
      } else {
        const beforeTextEdit = draft.beforeTextEdit && getPreviousText(draft.beforeTextEdit);
        localStorage.setItem(getKey(target), DRAFT_PREFIX + JSON.stringify({ ...draft, beforeTextEdit }));
      }
    } catch {
      return;
    }
  },
};
