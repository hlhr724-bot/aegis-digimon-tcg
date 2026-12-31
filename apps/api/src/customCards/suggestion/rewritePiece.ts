import type { ClauseValue } from "#api/customCards/suggestion/ClauseTemplate";
import { findDerivedRule } from "#api/customCards/suggestion/findDerivedRule";
import { getDerivedNumber } from "#api/customCards/suggestion/getDerivedNumber";
import { isPrintedLeaf } from "#api/customCards/suggestion/isPrintedLeaf";
import { listScriptLeaves } from "#api/customCards/suggestion/listScriptLeaves";
import { rewriteNames } from "#api/customCards/suggestion/rewriteNames";
import { displayOnlyKeys } from "#api/customCards/suggestion/displayOnlyKeys";
import { hasSameClauseValue } from "#api/customCards/suggestion/hasSameClauseValue";
import type { LearnedWording, SlotBinding } from "#api/customCards/suggestion/LearnedTemplate";
import { readClauseTemplate } from "#api/customCards/suggestion/readClauseTemplate";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";
import { scriptProseKeys } from "#api/customCards/suggestion/scriptProseKeys";

const keywordText = /\/keywords?(?:\/\d+)?\/raw$/;
const namesKey = /^(?:nameOrTrait|names|namesExact|traits)$/;
const exclusionKey = /^exclude(?:NameOrTrait|Names|Traits|CardIds)$/;

type RewriteParams = {
  source: LearnedWording;
  values: readonly ClauseValue[];
  bindings: readonly SlotBinding[];
  template?: string;
};

export function rewritePiece({ source, values, bindings, template }: RewriteParams): ScriptPiece | undefined {
  let isRewritten = true;
  const bindingByPath = new Map(bindings.map((binding) => [binding.path, binding]));

  function rewrite({ value, key, path }: { value: unknown; key: string; path: string }): unknown {
    if (scriptProseKeys.has(key) && typeof value === "string") {
      const slots = getPrintedSlots({ text: value, template });
      const text = rewriteProse({
        text: value,
        oldValues: slots ? source.values.slice(...slots) : source.values,
        values: slots ? values.slice(...slots) : values,
        isInOrder: slots !== undefined,
      });
      isRewritten &&= text !== undefined || !keywordText.test(path);
      return text;
    }
    if (Array.isArray(value) && value.every((item) => typeof item === "string")) {
      return rewriteNames({
        names: value,
        rewritten: value.map((item, position) =>
          String(rewrite({ value: item, key: "", path: `${path}/${position}` })),
        ),
        printed: source.values,
      });
    }
    if (typeof value !== "object" || value === null) {
      const binding = bindingByPath.get(path);
      const rule = findDerivedRule({ derived: source.derived, path, value });
      if (rule !== undefined) {
        const derived = getDerivedNumber({ derived: rule, values });
        isRewritten &&= derived > 0;
        return derived;
      }
      const replacement = binding && values[binding.slot];
      const isBracketed = typeof value === "string" && /^\[.*\]$/.test(value);
      return typeof replacement === "number"
        ? replacement * (binding?.sign ?? 1)
        : isBracketed && replacement !== undefined
          ? `[${replacement}]`
          : (replacement ?? value);
    }
    const children = Object.entries(value)
      .filter(([childKey]) => !displayOnlyKeys.has(childKey))
      .map(
        ([childKey, child]) =>
          [
            childKey,
            rewrite({ value: child, key: Array.isArray(value) ? key : childKey, path: `${path}/${childKey}` }),
          ] as const,
      )
      .filter(([, child]) => child !== undefined);
    if (Array.isArray(value)) {
      const items = children.map(([, child]) => child);
      const isChanged = key === "nameOrTrait" && JSON.stringify(items) !== JSON.stringify(value);
      return isChanged
        ? items.filter((_, position) => !isAliasEntry({ entry: value[position], printed: source.values }))
        : items;
    }
    const hasNewName =
      JSON.stringify(children.filter(([childKey]) => namesKey.test(childKey))) !==
      JSON.stringify(Object.entries(value).filter(([childKey]) => namesKey.test(childKey)));
    return Object.fromEntries(
      children.filter(
        ([childKey, child]) =>
          !hasNewName || !exclusionKey.test(childKey) || isAnyNamePrinted({ value: child, printed: values }),
      ),
    );
  }

  const piece = rewrite({ value: source.piece, key: "", path: "" }) as ScriptPiece;
  const isConsistent = (source.derived?.rules ?? []).every(
    (rule) => "field" in rule || values[rule.slot] === getDerivedNumber({ derived: rule, values }),
  );
  return isRewritten && isConsistent ? piece : undefined;
}

function isAliasEntry({ entry, printed }: { entry: unknown; printed: readonly ClauseValue[] }): boolean {
  const isReadInText = typeof entry === "object" && entry !== null && "match" in entry && entry.match === "text";
  return !isReadInText && !isAnyNamePrinted({ value: entry, printed });
}

type AnyNameParams = { value: unknown; printed: readonly ClauseValue[] };

function isAnyNamePrinted({ value, printed }: AnyNameParams): boolean {
  return listScriptLeaves({ value }).some(({ value: leaf }) => isPrintedName({ name: String(leaf), printed }));
}

function isPrintedName({ name, printed }: { name: string; printed: readonly ClauseValue[] }): boolean {
  return printed.some((value) => isPrintedLeaf({ value: name, printed: value }));
}

type SlotRangeParams = { text: string; template?: string };

function getPrintedSlots({ text, template }: SlotRangeParams): [start: number, end: number] | undefined {
  const part = readClauseTemplate({ text, reminders: new Set() });
  const position = template?.indexOf(part.template) ?? -1;
  if (template === undefined || position === -1 || template.includes(part.template, position + 1)) {
    return undefined;
  }
  const start = template.slice(0, position).match(/#|\[\*\]/g)?.length ?? 0;
  return [start, start + part.values.length];
}

type ProseParams = {
  text: string;
  oldValues: readonly ClauseValue[];
  values: readonly ClauseValue[];
  isInOrder: boolean;
};

function rewriteProse({ text, oldValues, values, isInOrder }: ProseParams): string | undefined {
  const names = oldValues.filter((value) => typeof value === "string").map(escapeRegExp);
  const plainNames = [...new Set(names)].sort((first, second) => second.length - first.length).join("|");
  const printedValue = new RegExp(
    `\\[([^\\]]*)\\]|\\d+${plainNames && `|(?<![a-z0-9])(?:${plainNames})(?![a-z0-9])`}`,
    "gi",
  );
  let isClear = true;
  let nextSlot = 0;
  const rewritten = text.replace(printedValue, (token, name: string | undefined) => {
    const current = name ?? (/^\d+$/.test(token) ? Number(token) : token);
    const slot =
      isInOrder && current !== token
        ? oldValues.findIndex((value, at) => at >= nextSlot && hasSameClauseValue(value, current))
        : -1;
    const replacements = values.filter((_, at) =>
      slot === -1 ? hasSameClauseValue(oldValues[at], current) : at === slot,
    );
    const [replacement] = replacements;
    if (replacement === undefined) {
      return token;
    }
    nextSlot = slot === -1 ? nextSlot : slot + 1;
    isClear &&= replacements.every((other) => hasSameClauseValue(other, replacement));
    return name === undefined ? String(replacement) : `[${replacement}]`;
  });
  const outsideNames = rewritten.replace(/\[[^\]]*\]/g, "");
  const hasOldName = oldValues.some(
    (value, slot) =>
      typeof value === "string" &&
      !values.some((other) => hasSameClauseValue(other, value)) &&
      !hasSameClauseValue(value, values[slot]) &&
      hasWords({ text: outsideNames, value }),
  );
  return isClear && !hasOldName ? rewritten : undefined;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function hasWords({ text, value }: { text: string; value: string }): boolean {
  return ` ${text.toLowerCase().replace(/[^a-z0-9]+/g, " ")} `.includes(
    ` ${value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim()} `,
  );
}
