const COLUMN_COUNT = 56;
const ROW_COUNT = 32;
const HALF_COLUMN_COUNT = COLUMN_COUNT / 2;
const STEP_WIDTH = 2;

export type SetCoverTone = "base" | "bright" | "deep" | "edge" | "spark" | "accent";

function createRandom(seed: string): () => number {
  let state = 1;
  for (const character of seed) {
    state = Math.imul(state ^ character.charCodeAt(0), 16_777_619);
  }
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}

type CellParams = { height: number; top: number; noise: number };

function getCellTone({ height, top, noise }: CellParams): SetCoverTone | undefined {
  if (height > top + 1) {
    return noise > 0.988 ? "spark" : undefined;
  }
  if (height > top) {
    return "edge";
  }
  if (noise < 0.1) {
    return undefined;
  }
  if (noise > 0.93) {
    return "accent";
  }
  if (noise > 0.86) {
    return "bright";
  }
  return noise > 0.3 + (height / top) * 0.35 ? "deep" : "base";
}

export function buildSetCoverPaths(name: string): Record<SetCoverTone, string> {
  const random = createRandom(`cover:${name}`);
  const tops = Array.from(
    { length: HALF_COLUMN_COUNT / STEP_WIDTH },
    (_, step) => 3 + random() * 9 + (step / (HALF_COLUMN_COUNT / STEP_WIDTH)) * 17 * random(),
  );
  const paths: Record<SetCoverTone, string> = { base: "", bright: "", deep: "", edge: "", spark: "", accent: "" };
  for (let row = 0; row < ROW_COUNT; row += 1) {
    for (let column = 0; column < HALF_COLUMN_COUNT; column += 1) {
      const top = tops[Math.floor(column / STEP_WIDTH)]!;
      const tone = getCellTone({ height: ROW_COUNT - row, top, noise: random() });
      if (tone) {
        paths[tone] += `M${column} ${row}h1v1h-1zM${COLUMN_COUNT - 1 - column} ${row}h1v1h-1z`;
      }
    }
  }
  return paths;
}
