const EXCERPT_LENGTH = 160;

export function buildNotificationExcerpt(body: string): string {
  const characters = Array.from(body);
  if (characters.length <= EXCERPT_LENGTH) {
    return body;
  }
  return `${characters
    .slice(0, EXCERPT_LENGTH - 1)
    .join("")
    .trimEnd()}…`;
}
