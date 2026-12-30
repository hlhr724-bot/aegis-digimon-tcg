const HASH_OFFSET = 2_166_136_261;
const HASH_PRIME = 16_777_619;
const HALF_COLUMN_COUNT = 3;
const ROW_COUNT = 6;
const FILL_CHANCE_BY_COLUMN = [0.38, 0.6, 0.74] as const;

function hashText(text: string): number {
  let hash = HASH_OFFSET;
  for (const character of text) {
    hash = Math.imul(hash ^ character.charCodeAt(0), HASH_PRIME);
  }
  return hash >>> 0;
}

function createRandom(seed: string): () => number {
  let state = hashText(seed) || 1;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}

export function buildSetGlyphCells(name: string): boolean[] {
  const random = createRandom(`glyph:${name || "set"}`);
  const cells = Array.from(
    { length: HALF_COLUMN_COUNT * ROW_COUNT },
    (_, index) => random() < FILL_CHANCE_BY_COLUMN[index % HALF_COLUMN_COUNT]!,
  );
  cells[8] ||= cells[11]!;
  cells[5] ||= !cells[4];
  return cells;
}
