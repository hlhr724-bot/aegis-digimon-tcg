import type { ScriptFamily, ScriptGrammar } from "#shared/customCards/script/ScriptGrammar";

type Params = { base: ScriptGrammar; extra: ScriptGrammar };

function mergeFamilies({ base, extra }: { base: ScriptFamily | undefined; extra: ScriptFamily }): ScriptFamily {
  if (base === undefined) {
    return extra;
  }
  const variants = Object.entries(extra.variants).map(([name, variant]) => {
    const official = base.variants[name];
    return [name, official ? { ...official, keys: { ...official.keys, ...variant.keys } } : variant] as const;
  });
  return { ...base, variants: { ...base.variants, ...Object.fromEntries(variants) } };
}

export function mergeScriptGrammars({ base, extra }: Params): ScriptGrammar {
  const families = Object.entries(extra.families).map(
    ([name, family]) => [name, mergeFamilies({ base: base.families[name], extra: family })] as const,
  );
  return {
    builtInReferences: [...base.builtInReferences, ...extra.builtInReferences],
    families: { ...base.families, ...Object.fromEntries(families) },
  };
}
