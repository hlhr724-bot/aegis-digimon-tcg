type TokenFacts = { name: string; facts: string };
type Params = { text: string; replace: (token: TokenFacts) => string };

const printedFacts = /\[([^\]]+)\]([^[(]{0,80}?)(\((?:digimon ?\/|[^()]* tokens are )(?:[^()]|\([^()]*\))*\))/gi;

export function replaceTokenFacts({ text, replace }: Params): string {
  return text.replace(
    printedFacts,
    (_, name: string, words: string, facts: string) => `[${name}]${words}${replace({ name, facts })}`,
  );
}
