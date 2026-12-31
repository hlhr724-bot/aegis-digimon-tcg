import type { ClauseValue } from "#api/customCards/suggestion/ClauseTemplate";
import { hasSameClauseValue } from "#api/customCards/suggestion/hasSameClauseValue";
import { isPrintedLeaf } from "#api/customCards/suggestion/isPrintedLeaf";

type Params = { names: readonly string[]; rewritten: readonly string[]; printed: readonly ClauseValue[] };

export function rewriteNames({ names, rewritten, printed }: Params): string[] {
  const isPrinted = names.map((name) => printed.some((value) => isPrintedLeaf({ value: name, printed: value })));
  const isAliasOfNewName = (position: number) => {
    const earlier = isPrinted.lastIndexOf(true, position);
    const meant = earlier === -1 ? isPrinted.indexOf(true) : earlier;
    return !isPrinted[position] && names[meant] !== rewritten[meant];
  };
  return rewritten.filter(
    (name, position) =>
      !isAliasOfNewName(position) &&
      (name === names[position] || rewritten.findIndex((other) => hasSameClauseValue(other, name)) === position),
  );
}
