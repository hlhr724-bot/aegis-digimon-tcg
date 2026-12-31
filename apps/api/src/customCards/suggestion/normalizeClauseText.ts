export function normalizeClauseText(text: string): string {
  return text
    .normalize("NFKC")
    .replace(/[〈《≪]/g, "<")
    .replace(/[〉》≫]/g, ">")
    .replace(/[【〔]/g, "[")
    .replace(/[】〕]/g, "]")
    .replace(/[‘’`´]/g, "'")
    .replace(/[“”„]/g, '"')
    .replace(/[‐‑‒–—−]/g, "-")
    .replace(/[•●･]/g, "・")
    .replace(/security a\./gi, "Security Attack")
    .replace(/(?<=\]) ?xD7 ?/g, " x ")
    .replace(/\[;|\}/g, (typo) => (typo === "}" ? "" : "["))
    .replace(/\s+/g, " ")
    .replace(/\blv\.? ?(?=\d)/gi, "Lv.")
    .replace(/\bw\/ (?=\[)/gi, "w/")
    .trim()
    .replace(/^use req\. ?<(.+)>$/i, "<Use Req. ($1)>");
}
