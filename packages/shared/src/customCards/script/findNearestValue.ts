const MAX_COMPARED_LENGTH = 60;

type DistanceParams = { left: string; right: string };

function getEditDistance({ left, right }: DistanceParams): number {
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let row = 1; row <= left.length; row += 1) {
    const current = [row];
    for (let column = 1; column <= right.length; column += 1) {
      const substitution = (previous[column - 1] ?? 0) + (left[row - 1] === right[column - 1] ? 0 : 1);
      current.push(Math.min((previous[column] ?? 0) + 1, (current[column - 1] ?? 0) + 1, substitution));
    }
    previous = current;
  }
  return previous[right.length] ?? 0;
}

type Params = { value: string; candidates: readonly string[] };

export function findNearestValue({ value, candidates }: Params): string | undefined {
  if (value.length === 0 || value.length > MAX_COMPARED_LENGTH) {
    return undefined;
  }
  const left = value.toLowerCase();
  let nearest: { candidate: string; distance: number } | undefined;
  for (const candidate of candidates) {
    const distance = getEditDistance({ left, right: candidate.toLowerCase() });
    const isClose = distance <= Math.max(1, Math.floor(Math.max(value.length, candidate.length) / 3));
    if (isClose && distance < (nearest?.distance ?? Infinity)) {
      nearest = { candidate, distance };
    }
  }
  return nearest?.candidate;
}
