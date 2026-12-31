type Params = { name: string; facts?: string };

export function getTokenFactsKey({ name, facts = "" }: Params): string {
  return `token:${name.trim().toLowerCase()}:${facts.toLowerCase().replace(/[^a-z0-9+-]+/g, "")}`;
}
