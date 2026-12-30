type Params = { x: number; width: number; faceWidth: number; index: number; count: number };

export function getCardColorBand({ x, width, faceWidth, index, count }: Params) {
  const left = index === 0 ? x : (faceWidth * index) / count;
  const right = index === count - 1 ? x + width : (faceWidth * (index + 1)) / count;
  return { x: left, width: right - left };
}
