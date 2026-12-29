type Params = { text: string; cost: number };

export function addPrintedDigivolutionCost({ text, cost }: Params): string {
  const line = text.trim().replace(/\.$/, "").trimEnd();
  const wrapped = line.startsWith("(") && line.endsWith(")");
  const body = wrapped ? line.slice(1, -1).trim() : line;
  const completed = `${body}: Cost ${cost}`;
  return wrapped ? `(${completed})` : completed;
}
