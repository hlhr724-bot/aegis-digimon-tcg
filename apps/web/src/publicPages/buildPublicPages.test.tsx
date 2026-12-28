import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildPublicPages } from "@/publicPages/buildPublicPages";
import { SITE_ORIGIN } from "@/publicPages/SITE_ORIGIN";

const template = readFileSync("index.html", "utf8");
const files = new Map(buildPublicPages({ template }).map((file) => [file.path, file.content]));
const pages = [...files].filter(([path]) => path.endsWith(".html"));

function findTitle(html: string): string | undefined {
  return /<title>([^<]*)<\/title>/.exec(html)?.[1];
}

describe("public pages", () => {
  it("gives every page its own title, description and heading", () => {
    const titles = pages.map(([, html]) => findTitle(html));
    const descriptions = pages.map(([, html]) => /<meta\s+name="description"\s+content="([^"]+)"/.exec(html)?.[1]);
    expect(new Set(titles).size).toBe(pages.length);
    expect(new Set(descriptions).size).toBe(pages.length);
    expect(pages.filter(([, html]) => html.match(/<h1[ >]/g)?.length !== 1).map(([path]) => path)).toEqual([]);
  });

  it("points each page except the shared home shell at its own canonical address", () => {
    const canonicals = pages.map(([path, html]) => [path, /<link rel="canonical" href="([^"]+?)\/?"/.exec(html)?.[1]]);
    const addresses = pages.map(([path]) => [
      path,
      path === "index.html" ? undefined : `${SITE_ORIGIN}/${path.replace(/\/index\.html$/, "")}`,
    ]);
    expect(canonicals).toEqual(addresses);
  });

  it("lists every page in the sitemap", () => {
    const addresses = [...files.get("sitemap.xml")!.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]!);
    const paths = addresses.map((address) =>
      [...new URL(address).pathname.split("/").filter(Boolean), "index.html"].join("/"),
    );
    expect(paths).toHaveLength(pages.length);
    expect(new Set(paths)).toEqual(new Set(pages.map(([path]) => path)));
  });

  it("links only to pages that exist from the rules guide", () => {
    const guides = pages.filter(([path]) => path.startsWith("how-to-play/") || path.startsWith("pt-br/"));
    expect(guides).toHaveLength(44);
    const broken = guides.flatMap(([path, html]) =>
      [...html.matchAll(/<a[^>]* href="(\/[^"]*)"/g)]
        .filter(([, target]) => !files.has([...target!.split("/").filter(Boolean), "index.html"].join("/")))
        .map(([, target]) => `${path} links to ${target}`),
    );
    expect(broken).toEqual([]);
  });

  it("publishes the rules text and keyword definitions in the page source", () => {
    const memory = files.get("how-to-play/memory-gauge/index.html")!;
    expect(memory).toContain('<html lang="en">');
    expect(memory).toContain(`hrefLang="pt-BR" href="${SITE_ORIGIN}/pt-br/como-jogar/memoria/"`);
    expect(files.get("pt-br/como-jogar/memoria/index.html")).toContain('<html lang="pt-BR">');
    expect(files.get("how-to-play/keywords/index.html")).toContain("<h3>Blocker</h3>");
  });

  it("keeps structured data valid", () => {
    const data = pages.map(([, html]) => /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1]);
    expect(() => data.map((text) => JSON.parse(text!))).not.toThrow();
  });

  it("stops the build when the HTML template loses a replaced tag", () => {
    expect(() => buildPublicPages({ template: template.replace("<title>", "<name>") })).toThrow("no longer contains");
  });
});
