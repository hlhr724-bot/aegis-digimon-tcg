type Params = { sentence: string; wording: string };
type MarkedText = { text: string; isDifferent: boolean };

function normalizeWord(word: string): string {
  return word.toLowerCase().replace(/^[^\p{L}\p{N}+-]+|[^\p{L}\p{N}]+$/gu, "");
}

function listSharedLengths({ words, others }: { words: string[]; others: string[] }): number[][] {
  const lengths = Array.from({ length: words.length + 1 }, () => Array<number>(others.length + 1).fill(0));
  for (let row = words.length - 1; row >= 0; row -= 1) {
    for (let column = others.length - 1; column >= 0; column -= 1) {
      lengths[row]![column] =
        words[row] === others[column]
          ? 1 + lengths[row + 1]![column + 1]!
          : Math.max(lengths[row + 1]![column]!, lengths[row]![column + 1]!);
    }
  }
  return lengths;
}

export function markWordDifferences({ sentence, wording }: Params): MarkedText[] {
  const printedWords = wording.trim().split(/\s+/);
  const words = printedWords.map(normalizeWord);
  const others = sentence.trim().split(/\s+/).map(normalizeWord);
  const lengths = listSharedLengths({ words, others });
  const marked: MarkedText[] = [];
  let column = 0;
  printedWords.forEach((printedWord, row) => {
    const nextColumn = others.findIndex(
      (other, index) =>
        index >= column && other === words[row] && lengths[row]![column] === 1 + lengths[row + 1]![index + 1]!,
    );
    const isDifferent = nextColumn === -1;
    column = isDifferent ? column : nextColumn + 1;
    const previous = marked.at(-1);
    if (previous?.isDifferent === isDifferent) {
      previous.text += ` ${printedWord}`;
    } else {
      marked.push({ text: printedWord, isDifferent });
    }
  });
  return marked;
}
