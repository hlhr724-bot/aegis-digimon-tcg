import { getCompiledCard } from "@aegis/shared/effects/data";
import { normalizePrintedTextKey } from "@/i18n/normalizePrintedTextKey";

type Params = {
  cardId?: string;
  timing?: string;
  source: string;
  text: string;
};

type Passage = { text: string; emphasized: boolean };

const markersAndReminders = /\[[^\]]*\]|【[^】]*】|［[^］]*］|＜[^＞]*＞|<[^>]*>|\([^)]*\)|（[^）]*）/gu;

function getInstructions(text: string): string[] {
  const masked = text.replace(markersAndReminders, (token) => "_".repeat(token.length));
  const boundaries =
    /(?<=。)(?!$)|(?<!\bLv\.)(?<=\.)(?=\s)|(?<=\S)(?=\s+Then,\s)|(?<=\band )(?=(?:you|it|this Digimon) may\b)|(?=\n[・•])/giu;
  const instructions: string[] = [];
  let start = 0;
  for (const match of masked.matchAll(boundaries)) {
    instructions.push(text.slice(start, match.index));
    start = match.index;
  }
  instructions.push(text.slice(start));
  return instructions;
}

function getActionText(instruction: string): string {
  return instruction.replace(/^(?:\s*(?:\[[^\]]+\]|【[^】]+】|［[^］]+］|（每回合\d+次）))+/u, "").trim();
}

function getOptionalHints({ cardId, timing }: Params): Set<string> {
  const hints = new Set<string>();
  const effects = cardId && timing ? getCompiledCard(cardId)?.effects : undefined;
  if (!Array.isArray(effects)) {
    return hints;
  }
  for (const effect of effects) {
    if (effect.trigger !== timing) {
      continue;
    }
    for (const action of effect.actions) {
      if (
        action.kind !== "RawUnparsed" &&
        action.optional &&
        action.effectTextPart &&
        !/\bopponent may\b/i.test(action.effectTextPart)
      ) {
        hints.add(normalizePrintedTextKey(getActionText(action.effectTextPart)));
      }
    }
  }
  return hints;
}

function hasOptionalChoice(instruction: string): boolean {
  const body = instruction.replace(markersAndReminders, " ");
  return /(?<!opponent )\bmay\b|\bby\s+[a-z]+ing\b/i.test(body);
}

export function getOptionalTriggerPassages(params: Params): Passage[] {
  const { source, text } = params;
  const original = getInstructions(source);
  const displayed = source === text ? original : getInstructions(text);
  if (original.length !== displayed.length) {
    return [{ text, emphasized: false }];
  }
  const hints = getOptionalHints(params);
  return displayed.flatMap((instruction, index): Passage[] => {
    const action = getActionText(original[index]!);
    const focus = getActionText(instruction);
    if (!focus || (!hints.has(normalizePrintedTextKey(action)) && !hasOptionalChoice(action))) {
      return [{ text: instruction, emphasized: false }];
    }
    const start = instruction.indexOf(focus);
    const prefix = instruction.slice(0, start);
    const suffix = instruction.slice(start + focus.length);
    return [
      { text: prefix, emphasized: false },
      { text: focus, emphasized: true },
      { text: suffix, emphasized: false },
    ].filter((part) => part.text.length > 0);
  });
}
