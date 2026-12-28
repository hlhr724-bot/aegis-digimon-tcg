import { publicPages } from "@/publicPages/publicPages";
import { SITE_ORIGIN } from "@/publicPages/SITE_ORIGIN";

type Params = { path: string };

export function setPageMetadata({ path }: Params): void {
  const page = publicPages.find((candidate) => candidate.path === path);
  document.title = page?.title ?? "Aegis";
  const description = document.head.querySelector('meta[name="description"]');
  description?.setAttribute("content", (page ?? publicPages[0]!).description);
  const canonical = document.head.querySelector('link[rel="canonical"]') ?? document.createElement("link");
  canonical.setAttribute("rel", "canonical");
  canonical.setAttribute("href", `${SITE_ORIGIN}${path}`);
  document.head.append(canonical);
}
