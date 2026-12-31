import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";

type Fields = Record<string, unknown>;
type Params = { piece: ScriptPiece; tokenNames?: readonly string[] };

export function nameSetTokens({ piece, tokenNames = [] }: Params): ScriptPiece {
  if (tokenNames.length === 0) {
    return piece;
  }
  const findName = (token: unknown) => {
    const printed = String(isFields(token) ? token.name : token).replace(/ token$/i, "");
    return tokenNames.find((name) => name.toLowerCase() === printed.toLowerCase());
  };
  return JSON.parse(JSON.stringify(piece), (_, value: unknown) => {
    if (!isFields(value) || value.kind !== "PlayToken" || !Array.isArray(value.tokens)) {
      return value;
    }
    const customTokens = value.tokens.map(findName);
    const { tokens: _tokens, controller: _controller, ...action } = value;
    return customTokens.includes(undefined) ? value : { ...action, kind: "PlayCustomToken", customTokens };
  }) as ScriptPiece;
}

function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
