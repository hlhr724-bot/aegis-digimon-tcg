import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { CardKind } from "@aegis/shared/schema/enums";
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isOptionalText(value: unknown): value is string | undefined {
  return value === undefined || typeof value === "string";
}

function parsePrintedText(value: unknown): PrintedText | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const { optionName } = value;
  const kind = Object.values(CardKind).find((choice) => choice === value.kind);
  if (kind === undefined || !isOptionalText(optionName)) {
    return undefined;
  }
  const printed: PrintedText = { kind, optionName };
  for (const { textKey } of Object.values(CustomTextSection)) {
    const text = value[textKey];
    if (!isOptionalText(text)) {
      return undefined;
    }
    printed[textKey] = text;
  }
  return printed;
}

function parseSavedDraft(value: unknown): SavedDraft | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const { textKey, text } = value;
  const beforeTextEdit = parsePrintedText(value.beforeTextEdit);
  const isBeforeRefused = value.beforeTextEdit !== undefined && !beforeTextEdit;
  if (typeof textKey !== "string" || typeof text !== "string" || isBeforeRefused) {
    return undefined;
  }
  return { textKey, text, beforeTextEdit };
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
      const saved = parseSavedDraft(JSON.parse(stored.slice(DRAFT_PREFIX.length)));
      return saved?.textKey === getPrintedTextKey(facts) ? saved : undefined;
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
