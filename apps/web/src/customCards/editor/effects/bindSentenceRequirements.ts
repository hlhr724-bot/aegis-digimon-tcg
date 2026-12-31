import { serializeRequirement } from "@aegis/shared/customCards/serializeRequirement";
import { scriptRequirementKeys, type ScriptRequirementKey } from "@aegis/shared/customCards/ScriptRequirementKey";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { getRequirementKey } from "@/customCards/editor/effects/getRequirementKey";
import type { SentenceRow } from "@/customCards/editor/effects/getSentenceRows";

type Params = {
  rows: SentenceRow[];
  suggestedCard?: CompiledCard;
  script?: CompiledCard;
};

export type RequirementRange = {
  key: ScriptRequirementKey;
  start: number;
  count: number;
  suggestedStart?: number;
};

export type MissingRequirement = {
  key: ScriptRequirementKey;
  start: number;
  remove: number;
  values: readonly unknown[];
};

type Group = {
  row: SentenceRow;
  values: readonly unknown[];
  suggestedStart: number;
  start?: number;
};

type AuthorLinesParams = { rows: readonly SentenceRow[]; key: ScriptRequirementKey; used: Set<number>; count: number };

type SearchParams = { stored: readonly string[]; wanted: readonly string[]; used: ReadonlySet<number> };

function findStoredRange({ stored, wanted, used }: SearchParams): number {
  if (!wanted.length) {
    return -1;
  }
  return stored.findIndex((_, i) => wanted.every((value, j) => !used.has(i + j) && value === stored[i + j]));
}

function foldRequirement(value: unknown): string {
  return serializeRequirement(value).toLowerCase();
}

function bindAuthorLines({ rows, key, used, count: storedCount }: AuthorLinesParams): void {
  const lines = rows.filter(
    (row) => !row.isUnderstood && !row.isPrintedOnly && getRequirementKey(row.clause.text) === key,
  );
  for (const row of lines) {
    let start = 0;
    while (used.has(start)) {
      start++;
    }
    let end = start;
    while (end < storedCount && !used.has(end) && (end === start || row === lines.at(-1))) {
      used.add(end);
      end++;
    }
    if (end > start) {
      row.requirements.push({ key, start, count: end - start });
    }
  }
}

export function bindSentenceRequirements({ rows, suggestedCard, script }: Params): void {
  const standalone = rows.filter((row) => row.isUnderstood && row.clause.effectCount === 0);
  const legacy =
    standalone.length === 1 && !rows.some((row) => row.clause.requirementCounts) ? standalone[0] : undefined;
  for (const key of scriptRequirementKeys) {
    const source = suggestedCard?.[key] ?? [];
    const groups: Group[] = [];
    const printed: Group[] = [];
    let offset = 0;
    for (const row of rows) {
      const count = row.clause.requirementCounts?.[key] ?? (row === legacy ? source.length : 0);
      if (!count) {
        continue;
      }
      if (row.isUnderstood) {
        const target = row.isPrintedOnly ? printed : groups;
        target.push({ row, values: source.slice(offset, offset + count), suggestedStart: offset });
      }
      offset += count;
    }
    const current = script?.[key]?.map(serializeRequirement) ?? [];
    const folded = script?.[key]?.map(foldRequirement) ?? [];
    const used = new Set<number>();
    for (const group of groups) {
      const wanted = group.values.map(serializeRequirement);
      const start = findStoredRange({ stored: current, wanted, used });
      if (start === -1) {
        continue;
      }
      group.start = start;
      for (let i = 0; i < wanted.length; i++) {
        used.add(start + i);
      }
      group.row.requirements.push({ key, start, count: wanted.length, suggestedStart: group.suggestedStart });
    }
    for (const group of groups.filter(({ start }) => start === undefined)) {
      const { row, values } = group;
      const start = findStoredRange({ stored: folded, wanted: values.map(foldRequirement), used });
      if (start === -1) {
        continue;
      }
      group.start = start;
      for (let i = 0; i < values.length; i++) {
        used.add(start + i);
      }
      (row.missingDetails ??= []).push({ key, start, remove: values.length, values });
    }
    for (const { row, values, suggestedStart } of printed) {
      for (const [index, value] of values.entries()) {
        const start = findStoredRange({ stored: folded, wanted: [foldRequirement(value)], used });
        if (start >= 0) {
          used.add(start);
          row.requirements.push({ key, start, count: 1, suggestedStart: suggestedStart + index });
        }
      }
    }
    let insertAt = 0;
    for (const group of groups) {
      if (group.start !== undefined) {
        insertAt = group.start + group.values.length;
        continue;
      }
      const stale = current.findIndex((_, i) => !used.has(i));
      const start = stale < 0 ? insertAt : stale;
      let remove = 0;
      while (remove < group.values.length && start + remove < current.length && !used.has(start + remove)) {
        used.add(start + remove);
        remove++;
      }
      const changes = (group.row.missingDetails ??= []);
      changes.push({ key, start, remove, values: group.values });
    }
    bindAuthorLines({ rows, key, used, count: current.length });
  }
}
