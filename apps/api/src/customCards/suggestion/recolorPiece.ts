import { bindInPrintedOrder } from "#api/customCards/suggestion/bindInPrintedOrder";
import { colorNames } from "#api/customCards/suggestion/colorNames";
import { colorWords } from "#api/customCards/suggestion/colorWords";
import { groupBy } from "#api/customCards/suggestion/groupBy";
import { listMeaningfulLeaves } from "#api/customCards/suggestion/listMeaningfulLeaves";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";
import { scriptProseKeys } from "#api/customCards/suggestion/scriptProseKeys";

type Params = { piece: ScriptPiece; official: string; printed: string };
type NewColors = { byColor: ReadonlyMap<string, string>; byPath: ReadonlyMap<string, string> };
type ValueParams = { value: unknown; path: string; isProse: boolean; newColors: NewColors };

const colorValue = new RegExp(`^(otherThan)?(${colorNames.join("|")})$`, "i");

export function recolorPiece({ piece, official, printed }: Params): ScriptPiece | undefined {
  const newColors = pairColors({ piece, official, printed });
  return newColors && (recolorValue({ value: piece, path: "", isProse: false, newColors }) as ScriptPiece);
}

function pairColors({ piece, official, printed }: Params): NewColors | undefined {
  const printedColors = printed.match(colorWords) ?? [];
  const slots = (official.match(colorWords) ?? []).map((color, slot) => ({
    slot,
    printed: color,
    value: printedColors[slot] ?? color,
    role: "name" as const,
  }));
  const byColor = new Map<string, string>();
  const byPath = new Map<string, string>();
  for (const sameColor of groupBy(slots, (slot) => slot.printed)) {
    const [{ printed: color, value: newColor } = { printed: "", value: "" }] = sameColor;
    if (sameColor.every(({ value }) => value === newColor)) {
      byColor.set(color, newColor);
      continue;
    }
    const leaves = listMeaningfulLeaves(piece).filter(({ value }) => String(value).toLowerCase() === color);
    const bindings = bindInPrintedOrder({ slots: sameColor, leaves });
    if (bindings === undefined || bindings.length < leaves.length) {
      return undefined;
    }
    for (const { path, slot } of bindings) {
      byPath.set(path, printedColors[slot] ?? color);
    }
  }
  return { byColor, byPath };
}

function recolorValue({ value, path, isProse, newColors }: ValueParams): unknown {
  if (typeof value === "string") {
    const recolor = (color: string) =>
      copyCase({ from: color, to: newColors.byPath.get(path) ?? newColors.byColor.get(color.toLowerCase()) ?? color });
    return isProse
      ? value.replace(colorWords, recolor)
      : value.replace(colorValue, (_, start = "", color: string) => `${start}${recolor(color)}`);
  }
  if (typeof value !== "object" || value === null) {
    return value;
  }
  const entries = Object.entries(value).flatMap(([key, child]): [string, unknown][] => {
    const isChildProse = isProse || scriptProseKeys.has(key);
    return isChildProse && hasUnclearColor({ value: child, newColors })
      ? []
      : [[key, recolorValue({ value: child, path: `${path}/${key}`, isProse: isChildProse, newColors })]];
  });
  return Array.isArray(value) ? entries.map(([, child]) => child) : Object.fromEntries(entries);
}

function hasUnclearColor({ value, newColors: { byColor, byPath } }: Pick<ValueParams, "value" | "newColors">): boolean {
  const colors = JSON.stringify(value)?.toLowerCase().match(colorWords) ?? [];
  return byPath.size > 0 && colors.some((color) => !byColor.has(color));
}

function copyCase({ from, to }: { from: string; to: string }): string {
  return /^[A-Z]/.test(from) ? `${to.charAt(0).toUpperCase()}${to.slice(1)}` : to;
}
