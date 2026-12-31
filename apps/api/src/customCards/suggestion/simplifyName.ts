export function simplifyName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/ \(app name\)$| token$/i, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}.]/gu, "")
    .replace(/(?<=\p{L}{3})s$/u, "");
}
