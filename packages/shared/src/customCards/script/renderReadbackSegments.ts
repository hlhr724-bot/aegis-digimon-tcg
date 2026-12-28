import type { ReadbackSegment, ReadbackValueSegment } from "#shared/customCards/script/CustomScriptReadback";
import { customScriptReadbackMessages } from "#shared/customCards/script/customScriptReadbackMessages";

type Messages = Readonly<Record<string, string>>;

export type RenderedReadbackPiece = { text: string; value?: ReadbackValueSegment };

function splitIdentifier(name: string): string {
  return name
    .replaceAll("/", " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .toLowerCase();
}

function getMessage({ key, messages }: { key: string; messages: Messages }): string {
  const message = messages[key] ?? customScriptReadbackMessages[key] ?? key;
  return message.replaceAll("＜", "<").replaceAll("＞", ">");
}

function renderValue({ segment, messages }: { segment: ReadbackValueSegment; messages: Messages }): string {
  const { value, labelKey, allowed } = segment;
  if (labelKey !== undefined) {
    return getMessage({ key: labelKey, messages });
  }
  if (value === null) {
    return getMessage({ key: "customCards.readback.value.null", messages });
  }
  if (typeof value === "boolean") {
    const name = splitIdentifier(String(segment.path.at(-1)));
    return value ? name : getMessage({ key: "customCards.readback.generic.not", messages }).replace("{value}", name);
  }
  const isIdentifier = typeof value === "string" && allowed.text === undefined && /^[a-z]+[A-Za-z]*$/.test(value);
  return isIdentifier ? splitIdentifier(value) : String(value);
}

function renderSegment({
  segment,
  messages,
}: {
  segment: ReadbackSegment;
  messages: Messages;
}): RenderedReadbackPiece[] {
  if (segment.type === "name") {
    return [{ text: splitIdentifier(segment.name) }];
  }
  if (segment.type === "value") {
    return [{ text: renderValue({ segment, messages }), value: segment }];
  }
  return getMessage({ key: segment.key, messages })
    .split(/(\{\w+\})/)
    .filter((part) => part !== "")
    .flatMap((part) =>
      part.startsWith("{") && part.endsWith("}")
        ? (segment.params[part.slice(1, -1)] ?? []).flatMap((inner) => renderSegment({ segment: inner, messages }))
        : [{ text: part }],
    );
}

function tidySpaces(pieces: readonly RenderedReadbackPiece[]): RenderedReadbackPiece[] {
  const tidy: RenderedReadbackPiece[] = [];
  for (const piece of pieces) {
    const previousText = tidy.at(-1)?.text ?? " ";
    const text = /[\s(]$/.test(previousText) ? piece.text.trimStart() : piece.text;
    if (/^[),.:;]/.test(text) && previousText.endsWith(" ")) {
      tidy.splice(-1, 1, ...tidy.slice(-1).map((last) => ({ ...last, text: last.text.trimEnd() })));
    }
    if (text !== "") {
      tidy.push({ ...piece, text });
    }
  }
  const last = tidy.pop();
  return [...tidy, ...(last ? [{ ...last, text: last.text.trimEnd() }] : [])].filter(({ text }) => text !== "");
}

type Params = { segments: readonly ReadbackSegment[]; messages?: Messages };

export function renderReadbackSegments({
  segments,
  messages = customScriptReadbackMessages,
}: Params): RenderedReadbackPiece[] {
  return tidySpaces(segments.flatMap((segment) => renderSegment({ segment, messages })));
}
