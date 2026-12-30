export function getCardSignature(creatorName?: string) {
  const text = creatorName?.trim() || "CUSTOM";
  const length = Array.from(text).length;
  const height = Math.min(52, Math.max(31, 4 + length * 2.6));
  return { text, height, length };
}
