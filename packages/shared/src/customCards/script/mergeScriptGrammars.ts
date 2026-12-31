import type {
  ScriptFamily,
  ScriptGrammar,
  ScriptValueShape,
  ScriptVariant,
} from "#shared/customCards/script/ScriptGrammar";

type Params = { base: ScriptGrammar; extra: ScriptGrammar };

function mergeShapes({ official, extra }: { official?: ScriptValueShape; extra: ScriptValueShape }): ScriptValueShape {
  return official?.values && extra.values
    ? { ...official, values: [...new Set([...official.values, ...extra.values])].sort() }
    : { ...official, ...extra };
}

function mergeVariants({ official, extra }: { official: ScriptVariant; extra: ScriptVariant }): ScriptVariant {
  const keys = Object.entries(extra.keys).map(
    ([key, shape]) => [key, mergeShapes({ official: official.keys[key], extra: shape })] as const,
  );
  return {
    ...official,
    keys: { ...official.keys, ...Object.fromEntries(keys) },
    ...(official.needs && { needs: [...official.needs, ...(extra.needs ?? [])] }),
  };
}

function mergeFamilies({ base, extra }: { base: ScriptFamily | undefined; extra: ScriptFamily }): ScriptFamily {
  if (base === undefined) {
    return extra;
  }
  const variants = Object.entries(extra.variants).map(([name, variant]) => {
    const official = base.variants[name];
    return [name, official ? mergeVariants({ official, extra: variant }) : variant] as const;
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
