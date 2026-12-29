import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { parseCustomCardFacts } from "@aegis/shared/customCards/parseCustomCardFacts";
import { getPrintedTextKey } from "@/customCards/editor/draft/getPrintedTextKey";

const DRAFT_PREFIX = "draft:";

export type LocalScriptDraft = { text: string; beforeTextEdit?: CustomCardFacts };
type SavedDraft = LocalScriptDraft & { textKey: string };

type CardTarget = { setId: string; cardNumber: number };

function getKey({ setId, cardNumber }: CardTarget): string {
  return `aegis.custom-card-script.${setId}.${cardNumber}`;
}

export const scriptDraftStorage = {
  read({ facts, ...target }: CardTarget & { facts: CustomCardFacts }): LocalScriptDraft | undefined {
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
      const previous = parseCustomCardFacts(saved.beforeTextEdit);
      return previous.ok ? { text: saved.text, beforeTextEdit: previous.facts } : undefined;
    } catch {
      return undefined;
    }
  },
  write({ draft, ...target }: CardTarget & { draft?: SavedDraft }): void {
    try {
      if (!draft) {
        localStorage.removeItem(getKey(target));
      } else {
        localStorage.setItem(getKey(target), DRAFT_PREFIX + JSON.stringify(draft));
      }
    } catch {
      return;
    }
  },
};
