type SpokenTiming = { phrase: string; label: string };

const self = "this (?:Digimon|Tamer|card)";
const opponent = "(?:your |the )?opponent['’]s";
const spokenTimings: readonly SpokenTiming[] = [
  { phrase: `when(?:ever)? ${self} attacks`, label: "[When Attacking]" },
  { phrase: `when(?:ever)? (?:you play ${self}|${self} is played)`, label: "[On Play]" },
  { phrase: `when(?:ever)? (?:you digivolve into ${self}|${self} digivolves)`, label: "[When Digivolving]" },
  { phrase: `when(?:ever)? ${self} is deleted`, label: "[On Deletion]" },
  { phrase: `at the end of (?:the|its|${self}['’]s) attack`, label: "[End of Attack]" },
  { phrase: "at the start of your main phase", label: "[Start of Your Main Phase]" },
  { phrase: `at the start of ${opponent} main phase`, label: "[Start of Opponent's Main Phase]" },
  { phrase: "at the start of your turn", label: "[Start of Your Turn]" },
  { phrase: "at the end of your turn", label: "[End of Your Turn]" },
  { phrase: `at the start of ${opponent} turn`, label: "[Start of Opponent's Turn]" },
  { phrase: `at the end of ${opponent} turn`, label: "[End of Opponent's Turn]" },
  { phrase: "at the end of (?:each|every) turn", label: "[End of All Turns]" },
  { phrase: "during your turn", label: "[Your Turn]" },
  { phrase: `during ${opponent} turn`, label: "[Opponent's Turn]" },
];
const printedLabel = /^\s*\[/;
const printedKeyword = /^\s*[＜<]/;

export function addKeywordTimingLabels(text: string): string {
  const labeled = spokenTimings.reduce(
    (current, { phrase, label }) =>
      current.replace(
        new RegExp(`(^|[.\\n]\\s*)(once per turn, )?${phrase},\\s*(it\\b(?!['’]))?`, "gi"),
        (_match, start: string, limit?: string, pronoun?: string) =>
          `${start}${label} ${limit ? "[Once Per Turn] " : ""}${pronoun ? "this Digimon" : ""}`,
      ),
    text,
  );
  return labeled.trim() === "" || printedLabel.test(labeled) || printedKeyword.test(labeled)
    ? labeled
    : `[All Turns] ${labeled}`;
}
