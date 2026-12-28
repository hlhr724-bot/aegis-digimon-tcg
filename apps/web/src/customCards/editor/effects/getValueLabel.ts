import type { ReadbackValueSegment } from "@aegis/shared/customCards/script/CustomScriptReadback";
import { getReadbackText } from "@/customCards/editor/effects/getReadbackText";
import type { ReadbackMessages } from "@/customCards/editor/effects/ReadbackMessages";

type Params = { segment: ReadbackValueSegment; value: string | boolean; messages: ReadbackMessages };

export function getValueLabel({ segment, value, messages }: Params): string {
  const current = String(segment.value);
  const field = segment.path.filter((part) => typeof part === "string").at(-1);
  const names = [`customCards.readback.value.${field}.${value}`];
  if (segment.labelKey !== undefined) {
    const scope = segment.labelKey.replace(/(One|Other)$/, "");
    if (scope.endsWith(`.${current}`)) {
      names.unshift(`${scope.slice(0, -current.length)}${value}`);
    }
  }
  const labelKey = names.flatMap((name) => [name, `${name}One`]).find((key) => Object.hasOwn(messages, key));
  const { labelKey: _currentLabelKey, ...unlabelled } = segment;
  return getReadbackText({
    segments: [{ ...unlabelled, value, ...(labelKey !== undefined && { labelKey }) }],
    messages,
  });
}
