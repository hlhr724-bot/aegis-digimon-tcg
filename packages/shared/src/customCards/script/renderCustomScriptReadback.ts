import type { CustomScriptReadback, ReadbackSegment } from "#shared/customCards/script/CustomScriptReadback";
import { customScriptReadbackMessages } from "#shared/customCards/script/customScriptReadbackMessages";
import { renderReadbackSegments } from "#shared/customCards/script/renderReadbackSegments";

type Params = { readback: CustomScriptReadback; messages?: Readonly<Record<string, string>> };

export function renderCustomScriptReadback({ readback, messages = customScriptReadbackMessages }: Params): string {
  function renderSentence(segments: readonly ReadbackSegment[]): string {
    const text = renderReadbackSegments({ segments, messages })
      .map((piece) => piece.text)
      .join("");
    return `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
  }

  const effects = readback.effects.map(({ trigger, frequency, optional, condition, cost, details, actions }) => {
    const wrappers = Object.entries({ condition, cost, optional }).filter(([, segments]) => segments !== undefined);
    const headline = [trigger, frequency ?? [], ...details]
      .filter((segments) => segments.length > 0)
      .map((segments) => renderSentence(segments));
    return [
      headline.join(" | "),
      ...wrappers.map(([name, segments]) =>
        renderSentence([
          {
            type: "text",
            key: `customCards.readback.wrap.${name}`,
            params: { value: segments ?? [], sentence: [] },
          },
        ]),
      ),
      ...actions.map(({ segments }) => `- ${renderSentence(segments)}.`),
    ].join("\n");
  });
  const cardDetails = readback.cardDetails.map(({ segments }) => renderSentence(segments));
  const printedOnly = readback.printedOnly.map((sentence, index) =>
    renderSentence([
      {
        type: "text",
        key: "customCards.readback.CompiledCard.printedOnly",
        params: { value: [{ type: "value", path: ["printedOnly", index], value: sentence, allowed: {} }] },
      },
    ]),
  );
  return [...cardDetails, ...effects, ...printedOnly].join("\n\n");
}
