import type { ReadbackSegment } from "@aegis/shared/customCards/script/CustomScriptReadback";
import { isFaceUpSecurityEffect } from "@aegis/shared/customCards/isFaceUpSecurityEffect";
import { customScriptReadbackMessages } from "@aegis/shared/customCards/script/customScriptReadbackMessages";
import { readCustomScript } from "@aegis/shared/customCards/script/readCustomScript";
import { renderReadbackSegments } from "@aegis/shared/customCards/script/renderReadbackSegments";
import type { CardEffect } from "@aegis/shared/effects/ir/card";
import type { EffectFrequency } from "@aegis/shared/effects/ir/triggers";
import { PRINTED_TIMING_LABELS } from "@aegis/shared/effects/printedClauses";
import { capitalizeFirst } from "@/customCards/editor/effects/capitalizeFirst";
import { getEffectDetails } from "@/customCards/editor/effects/getEffectDetails";

type Params = { original: string; previous?: CardEffect; effect: CardEffect };

const FREQUENCIES: Record<EffectFrequency, string> = {
  OncePerTurn: "[Once Per Turn]",
  TwicePerTurn: "[Twice Per Turn]",
};

function printSegments(segments: readonly ReadbackSegment[]): string {
  return renderReadbackSegments({ segments })
    .map(({ text }) => text)
    .join("")
    .replace(/<([^<>]+)>/g, "＜$1＞")
    .replace(/\b1 cards\b/g, "1 card")
    .replaceAll(" (if you decline, stop here)", "")
    .replaceAll(" while this effect is active", "")
    .trim();
}

function printTiming(effect: CardEffect): string {
  const label = PRINTED_TIMING_LABELS[effect.trigger];
  const limit = effect.frequency ? FREQUENCIES[effect.frequency] : "";
  const place = isFaceUpSecurityEffect(effect) && label ? "[Security] " : "";
  return place + (label ? `[${label}]` : "") + limit;
}

function printBody(effect: CardEffect): string {
  const [readback] = readCustomScript({ effects: [effect] }).effects;
  if (!readback) {
    return "";
  }
  const details = getEffectDetails(readback).map(printSegments);
  const actions = readback.actions.map(({ segments }) => printSegments(segments)).join(", then ");
  const parts = [...details, actions].filter(Boolean);
  if (!parts.length) {
    return "";
  }
  let body = parts.join(" ");
  if (effect.trigger === "Static" && !actions && effect.keywords?.length && !readback.condition) {
    body = body.replace(/^has (?=＜)/, "");
  }
  if (readback.optional) {
    body = `${printSegments(readback.optional)}: ${body}`;
  }
  if (readback.cost) {
    body = `by ${printSegments(readback.cost)}, ${body}`;
  }
  if (readback.condition) {
    body = `if ${printSegments(readback.condition)}, ${body}`;
  }
  if (!PRINTED_TIMING_LABELS[effect.trigger] && effect.trigger !== "Static") {
    const trigger = customScriptReadbackMessages[`customCards.readback.value.trigger.${effect.trigger}`];
    if (!trigger) {
      return "";
    }
    body = `${trigger}, ${body}`;
  }
  const punctuation = /[.!?＞]$/.test(body) ? "" : ".";
  return capitalizeFirst(body) + punctuation;
}

function normalizeWording(text: string): string {
  return text
    .toLowerCase()
    .replace(/[＜<]draw (\d+)[＞>]\.?(?:\s*\(draw \1 cards? from your deck\.\))?/g, "draw $1")
    .replace(/\bdraw (\d+) cards?\b/g, "draw $1")
    .replace(/if you have (\d+) or more cards? in your (trash|hand|security)/g, "if your $2 has at least $1 cards")
    .replace(/\b1 cards\b/g, "1 card")
    .replace(/\.$/, "")
    .trim();
}

type NumberParams = { text: string; before: string; after: string };

function replacePrintedNumber({ text, before, after }: NumberParams): string | undefined {
  const numbers = /(?<![\w.])[-+]?\d+|(?<=Lv\.)\d+/gi;
  const mask = (line: string) => line.replace(numbers, "#").replace(/# cards?\b/gi, "# card");
  if (mask(before) !== mask(after)) {
    return undefined;
  }
  const oldValues: string[] = before.match(numbers) ?? [];
  const newValues: string[] = after.match(numbers) ?? [];
  const changed = oldValues.flatMap((value, index) => (value === newValues[index] ? [] : [index]));
  if (oldValues.length !== newValues.length || changed.length !== 1) {
    return undefined;
  }
  const oldValue = oldValues[changed[0]!]!;
  const newValue = newValues[changed[0]!]!;
  const printedValues = normalizeWording(text).match(numbers) ?? [];
  if (oldValues.length !== printedValues.length || oldValues.some((value, index) => value !== printedValues[index])) {
    return undefined;
  }
  const draw = /([＜<]Draw )([0-9]+)([＞>]\.?\s*\(Draw )\2 cards?( from your deck\.\))/gi;
  const matches = [...text.matchAll(numbers)];
  if (matches.length !== oldValues.length) {
    const reminders = [...text.matchAll(draw)].filter((match) => match[2] === oldValue);
    if (reminders.length !== 1 || oldValues.indexOf(oldValue) !== oldValues.lastIndexOf(oldValue)) {
      return undefined;
    }
    return text.replace(draw, (original, start, amount, middle, end) =>
      amount === oldValue
        ? `${start}${newValue}${middle}${newValue} ${newValue === "1" ? "card" : "cards"}${end}`
        : original,
    );
  }
  const match = matches[changed[0]!];
  if (!match) {
    return undefined;
  }
  const prefix = text.slice(0, match.index);
  if (prefix.lastIndexOf("[") > prefix.lastIndexOf("]")) {
    return undefined;
  }
  const suffix = text
    .slice(match.index + oldValue.length)
    .replace(/^ cards?\b/i, newValue === "1" ? " card" : " cards");
  return prefix + newValue + suffix;
}

export function printEditedEffect({ original, previous, effect }: Params): string | undefined {
  const timing = printTiming(effect);
  const body = printBody(effect);
  if (!body) {
    return undefined;
  }
  if (previous && original) {
    const oldBody = printBody(previous);
    const prefix = printTiming(previous);
    const text = original.startsWith(prefix) ? original.slice(prefix.length).trimStart() : "";
    if (text && prefix === timing && normalizeWording(text) === normalizeWording(body)) {
      return original;
    }
    if (oldBody && oldBody === body && text) {
      return [timing, text].filter(Boolean).join(" ");
    }
    if (oldBody && prefix === timing) {
      const updated = replacePrintedNumber({ text: original, before: oldBody, after: body });
      if (updated) {
        return updated;
      }
    }
  }
  return [timing, body].filter(Boolean).join(" ");
}
