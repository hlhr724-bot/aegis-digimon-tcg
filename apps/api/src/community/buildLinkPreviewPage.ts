type Params = {
  origin: string;
  path: string;
  title: string;
  description: string;
  imagePath: string;
  themeColor?: string;
};

export const SITE_NAME = "Aegis";

export const SITE_DESCRIPTION = "Play the Digimon Card Game online. Build decks, share them, and battle other players.";

export const SITE_IMAGE_PATH = "/branding/aegis-app-icon-512.png";

export function buildLinkPreviewPage({ origin, path, title, description, imagePath, themeColor }: Params): string {
  const url = escapeHtmlAttribute(new URL(path, origin).href);
  const image = escapeHtmlAttribute(new URL(imagePath, origin).href);
  const safeTitle = escapeHtmlAttribute(title);
  const safeDescription = escapeHtmlAttribute(description);
  const paragraphs = safeDescription
    .split("\n")
    .map((line) => `<p>${line}</p>`)
    .join("\n");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${safeTitle}</title>
<meta name="description" content="${safeDescription}">
<link rel="canonical" href="${url}">
<meta property="og:site_name" content="${SITE_NAME}">
<meta property="og:type" content="website">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${safeTitle}">
<meta property="og:description" content="${safeDescription}">
<meta property="og:image" content="${image}">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${safeTitle}">
<meta name="twitter:description" content="${safeDescription}">
<meta name="twitter:image" content="${image}">
${themeColor ? `<meta name="theme-color" content="${escapeHtmlAttribute(themeColor)}">\n` : ""}</head>
<body>
<h1>${safeTitle}</h1>
${paragraphs}
<a href="${url}">${SITE_NAME}</a>
</body>
</html>`;
}

function escapeHtmlAttribute(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]!,
  );
}
