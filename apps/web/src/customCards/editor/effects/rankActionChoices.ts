type Choice = { value: string; label: string; note: string };
type Params<Ranked extends Choice> = { choices: readonly Ranked[]; sentence?: string };
type RankedChoices<Ranked extends Choice> = { matches: Ranked[]; others: Ranked[] };

const MATCHES_MAX = 5;
const COMMON_WORD_SHARE = 0.15;
const PRINTED_TIMINGS = /\[[^\]]*\]/g;
const FILLER_WORDS: ReadonlySet<string> = new Set(
  "each every from have into less more other some something than that their them then they this turn when with would your".split(
    " ",
  ),
);

function listWordStems(text: string): Set<string> {
  const words = text.toLowerCase().match(/\p{L}{4,}|\bdp\b/gu) ?? [];
  const meaningfulWords = words.filter((word) => !FILLER_WORDS.has(word));
  return new Set(meaningfulWords.map((word) => word.replace(/(?:ing|ed|es|e|s)$/, "")));
}

export function rankActionChoices<Ranked extends Choice>({
  choices,
  sentence = "",
}: Params<Ranked>): RankedChoices<Ranked> {
  const entries = choices.map((choice) => ({
    choice,
    stems: listWordStems(`${choice.value.replaceAll(/([a-z])([A-Z])/g, "$1 $2")} ${choice.label} ${choice.note}`),
  }));
  const entriesByStem = [...listWordStems(sentence.replace(PRINTED_TIMINGS, ""))].flatMap((stem) => {
    const found = entries.filter(({ stems }) => stems.has(stem));
    return found.length === 0 || found.length > choices.length * COMMON_WORD_SHARE ? [] : [found];
  });
  const getScore = (entry: (typeof entries)[number]) =>
    entriesByStem.reduce((total, found) => total + (found.includes(entry) ? 1 / found.length : 0), 0) /
    entry.stems.size;
  const sortByScore = (unsorted: typeof entries) =>
    [...unsorted].sort((first, second) => getScore(second) - getScore(first));
  const simplestPerWord = entriesByStem.map((found) =>
    found.reduce((simplest, entry) => (entry.stems.size < simplest.stems.size ? entry : simplest)),
  );
  const matches = [...new Set([...simplestPerWord, ...sortByScore([...new Set(entriesByStem.flat())])])]
    .slice(0, MATCHES_MAX)
    .map(({ choice }) => choice);
  return { matches, others: choices.filter((choice) => !matches.includes(choice)) };
}
